import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { assertIsTestDatabase } from '../setup/testDb.js';
import { aplicarSeedHomologacao } from '../../src/scripts/seedHomologacao.js';

// Aplica o seed de homologação no MySQL de teste e confere que as contas e os dados
// funcionam pela API, do jeito que o front no modo real vai usar.

const EMAILS = [
  'docente@serlabs.edu.br',
  'docente2@serlabs.edu.br',
  'tecnico@serlabs.edu.br',
  'tecnico.ti@serlabs.edu.br',
  'administrador@serlabs.edu.br',
];
const LABORATORIOS = [
  'Informática LAB 01',
  'Informática LAB 02',
  'Anatomia 1',
  'Anatomia 2',
  'Enfermagem 1',
  'Microbiologia e Parasitologia',
  'Farmacotécnica, Farmacognosia e Bromatologia',
  'Habilidades para Odontologia',
];

async function limparSeed() {
  const placeholders = EMAILS.map(() => '?').join(', ');
  const placeholdersLabs = LABORATORIOS.map(() => '?').join(', ');
  await query(
    `DELETE e FROM equipamentos e JOIN laboratorios l ON l.id = e.laboratorio_id WHERE l.nome IN (${placeholdersLabs})`,
    LABORATORIOS,
  );
  await query(
    `DELETE t FROM turmas t JOIN usuarios u ON u.id = t.docente_id WHERE u.email IN (${placeholders})`,
    EMAILS,
  );
  await query(`DELETE FROM usuarios WHERE email IN (${placeholders})`, EMAILS);
  await query(
    `DELETE l FROM laboratorios l
     LEFT JOIN reservas r ON r.laboratorio_id = l.id
     WHERE r.id IS NULL AND l.nome IN (${placeholdersLabs})`,
    LABORATORIOS,
  );
}

async function login(email, senha) {
  const res = await request(app).post('/api/users/login').send({ email, senha });
  expect(res.status).toBe(200);
  return res.body;
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  await limparSeed();
});

afterAll(async () => {
  await limparSeed();
  await pool.end();
});

describe('Integração: seed de homologação', () => {
  it('pode rodar duas vezes sem duplicar usuários, laboratórios ou turmas', async () => {
    const primeira = await aplicarSeedHomologacao();
    const segunda = await aplicarSeedHomologacao();

    expect(segunda).toEqual(primeira);

    const usuarios = await query(
      `SELECT email, perfil, must_change_password FROM usuarios WHERE email IN (${EMAILS.map(() => '?').join(', ')})`,
      EMAILS,
    );
    expect(usuarios).toHaveLength(5);
    expect(usuarios.every((u) => Number(u.must_change_password) === 0)).toBe(true);

    const labs = await query(
      `SELECT nome FROM laboratorios WHERE nome IN (${LABORATORIOS.map(() => '?').join(', ')})`,
      LABORATORIOS,
    );
    expect(labs.map((lab) => lab.nome).sort()).toEqual([...LABORATORIOS].sort());

    const equipamentos = await query(
      `SELECT e.nome, e.estado, l.nome AS lab_nome
       FROM equipamentos e
       JOIN laboratorios l ON l.id = e.laboratorio_id
       WHERE l.nome IN (${LABORATORIOS.map(() => '?').join(', ')})`,
      LABORATORIOS,
    );
    expect(equipamentos.length).toBeGreaterThanOrEqual(16);
    expect(equipamentos.some((e) => e.estado === 'OPERACIONAL')).toBe(true);
    expect(equipamentos.some((e) => e.estado === 'EM_MANUTENCAO')).toBe(true);
  });

  it('os dados iniciais do schema.sql chegam com acento correto', async () => {
    const areas = await query('SELECT codigo, nome FROM areas ORDER BY codigo');
    expect(areas).toEqual([
      { codigo: 'SAUDE', nome: 'Saúde' },
      { codigo: 'TI', nome: 'Tecnologia da Informação' },
    ]);
    const [coordenacao] = await query(
      "SELECT nome FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
    );
    expect(coordenacao.nome).toBe('Coordenação Geral');
  });

  it('recusa rodar em produção', async () => {
    await expect(
      aplicarSeedHomologacao({ ...process.env, NODE_ENV: 'production' }),
    ).rejects.toThrow('NODE_ENV=production');
  });

  it('o Docente entra com docente123 e vê as 6 turmas ativas dele', async () => {
    const { token, user } = await login('docente@serlabs.edu.br', 'docente123');
    expect(user).toMatchObject({ perfil: 'DOCENTE', must_change_password: false });

    const res = await request(app)
      .get('/api/turmas/minhas')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data).toHaveLength(6);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          turma: 'BIO020MNA',
          qtd_alunos: 70,
          turno: 'MANHA',
          horario: '07:30-10:15',
          dias_semana: 'TER,QUI',
        }),
      ]),
    );
    expect(res.body.data.map((t) => t.turma)).not.toContain('FAR070INA');
  });

  it('os Técnicos entram com tecnico123 e cada um fica na sua área', async () => {
    const [areas] = await Promise.all([query('SELECT id, codigo FROM areas')]);
    const areaId = Object.fromEntries(areas.map((a) => [a.codigo, a.id]));

    const saude = await login('tecnico@serlabs.edu.br', 'tecnico123');
    const ti = await login('tecnico.ti@serlabs.edu.br', 'tecnico123');

    const perfilSaude = await request(app)
      .get(`/api/users/${saude.user.id}`)
      .set('Authorization', `Bearer ${saude.token}`)
      .expect(200);
    const perfilTi = await request(app)
      .get(`/api/users/${ti.user.id}`)
      .set('Authorization', `Bearer ${ti.token}`)
      .expect(200);

    expect(perfilSaude.body.data).toMatchObject({ perfil: 'TECNICO', area_id: areaId.SAUDE });
    expect(perfilTi.body.data).toMatchObject({ perfil: 'TECNICO', area_id: areaId.TI });
  });

  it('o ADMIN padrão entra com admin123, sem troca de senha obrigatória', async () => {
    const { user } = await login('administrador@serlabs.edu.br', 'admin123');
    expect(user).toMatchObject({ perfil: 'ADMIN', must_change_password: false });
  });

  it('cria equipamentos operacionais e em manutenção para os laboratórios', async () => {
    const { token } = await login('tecnico.ti@serlabs.edu.br', 'tecnico123');
    const [labTi] = await query("SELECT id FROM laboratorios WHERE nome = 'Informática LAB 01'");

    const res = await request(app)
      .get(`/api/laboratorios/${labTi.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.equipamentos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          nome: 'Computadores Dell OptiPlex',
          estado: 'OPERACIONAL',
        }),
        expect.objectContaining({
          nome: 'Switch Cisco 24 Portas',
          estado: 'EM_MANUTENCAO',
        }),
      ]),
    );
  });
});
