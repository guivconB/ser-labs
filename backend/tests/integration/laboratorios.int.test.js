import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// HTTP -> Express -> controller -> service -> model -> MySQL real, sem mocks.
// Confere que o SQL roda no schema.sql atual e que os erros do MySQL
// (UNIQUE(area_id, nome) e FK de area_id) chegam como o controller espera.

// Todo laboratório criado aqui usa este prefixo, para a limpeza nunca tocar em outros dados.
const PREFIXO = '[teste-integracao]';
const nome = (sufixo) => `${PREFIXO} ${sufixo}`;

const SEED = { email: 'coordenacao@serlabs.edu.br', senha: 'coordenacao123' };
const SAUDE = 1;
const TI = 2;

async function limparLaboratoriosDeTeste() {
  await query('DELETE FROM laboratorios WHERE nome LIKE ?', [`${PREFIXO}%`]);
}

let token;

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  await limparLaboratoriosDeTeste();

  const login = await request(app).post('/api/users/login').send(SEED);
  expect(login.status).toBe(200);
  token = login.body.token;
});

afterAll(async () => {
  await limparLaboratoriosDeTeste();
  await pool.end();
});

const autenticado = (req) => req.set('Authorization', `Bearer ${token}`);
const criar = (dados) => autenticado(request(app).post('/api/laboratorios')).send(dados);
const listar = (query) => autenticado(request(app).get('/api/laboratorios')).query(query);

describe('Integração: laboratórios com MySQL real', () => {
  it('as áreas do schema.sql vêm com as regras de reserva', async () => {
    const res = await autenticado(request(app).get('/api/areas'));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: SAUDE,
          codigo: 'SAUDE',
          antecedencia_min_horas: 72,
          antecedencia_max_dias: 15,
          lotacao_padrao: 35,
          duracao_bloco_min: 50,
          buffer_min: 5,
        }),
        expect.objectContaining({ id: TI, codigo: 'TI', antecedencia_max_dias: null }),
      ]),
    );
  });

  it('ciclo de vida: cadastro, busca, edição, filtro e desativação', async () => {
    // 1. Cadastra
    const cadastro = await criar({
      area_id: SAUDE,
      nome: nome('Anatomia'),
      capacidade: 35,
      localizacao: 'Bloco B',
    });
    expect(cadastro.status).toBe(201);
    const { id } = cadastro.body.data;
    expect(cadastro.body.data).toMatchObject({
      area_id: SAUDE,
      area_codigo: 'SAUDE',
      capacidade: 35,
      localizacao: 'Bloco B',
      descricao: null,
      ativo: true,
    });

    // 2. Busca por id
    const busca = await autenticado(request(app).get(`/api/laboratorios/${id}`));
    expect(busca.status).toBe(200);
    expect(busca.body.data.nome).toBe(nome('Anatomia'));
    expect(busca.body.data.equipamentos).toEqual([]);

    // 3. Edita a capacidade (mesma área)
    const editar = (dados) =>
      autenticado(request(app).put(`/api/laboratorios/${id}`)).send({
        area_id: SAUDE,
        nome: nome('Anatomia'),
        capacidade: 20,
        ...dados,
      });

    const edicao = await editar({});
    expect(edicao.status).toBe(200);
    expect(edicao.body.data).toMatchObject({ area_id: SAUDE, capacidade: 20, localizacao: null });

    // 3b. Trocar a área é recusado e o laboratório continua na área original
    const trocaDeArea = await editar({ area_id: TI });
    expect(trocaDeArea.status).toBe(400);
    expect(trocaDeArea.body).toEqual({ error: 'A área de um laboratório não pode ser alterada' });

    // 4. Continua no filtro da área original, e não aparece na outra
    const daArea = await listar({ area_id: SAUDE });
    expect(daArea.body.data.map((lab) => lab.id)).toContain(id);

    const daOutraArea = await listar({ area_id: TI });
    expect(daOutraArea.body.data.map((lab) => lab.id)).not.toContain(id);

    // 5. Desativa: some da lista padrão, aparece em ativo=false
    const desativacao = await autenticado(request(app).delete(`/api/laboratorios/${id}`));
    expect(desativacao.status).toBe(200);

    const ativos = await listar({});
    expect(ativos.body.data.map((lab) => lab.id)).not.toContain(id);

    const inativos = await listar({ ativo: 'false' });
    expect(inativos.body.data.map((lab) => lab.id)).toContain(id);

    // A Coordenação continua vendo o inativo pelo id, já com ativo em boolean
    const inativoPorId = await autenticado(request(app).get(`/api/laboratorios/${id}`));
    expect(inativoPorId.status).toBe(200);
    expect(inativoPorId.body.data.ativo).toBe(false);

    // 6. Desativar de novo responde 404
    const deNovo = await autenticado(request(app).delete(`/api/laboratorios/${id}`));
    expect(deNovo.status).toBe(404);

    // 7. Reativa: volta para a lista padrão; reativar de novo responde 404
    const reativar = () => autenticado(request(app).patch(`/api/laboratorios/${id}/reativar`));

    const reativacao = await reativar();
    expect(reativacao.status).toBe(200);
    expect(reativacao.body.data.ativo).toBe(true);

    const ativosDeNovo = await listar({});
    expect(ativosDeNovo.body.data.map((lab) => lab.id)).toContain(id);

    expect((await reativar()).status).toBe(404);
  });

  it('nome repetido na mesma área responde 409, mas é permitido em outra área', async () => {
    const dados = { area_id: SAUDE, nome: nome('Duplicado'), capacidade: 10 };

    expect((await criar(dados)).status).toBe(201);
    expect((await criar(dados)).status).toBe(409);
    expect((await criar({ ...dados, area_id: TI })).status).toBe(201);
  });

  it('área inexistente responde 400', async () => {
    const res = await criar({ area_id: 99, nome: nome('Sem área'), capacidade: 10 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Área não encontrada' });
  });
});
