import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// Turmas contra o MySQL real. Além do fluxo da Coordenação, confere que os limites da validação
// batem com as colunas da tabela: o maior valor aceito grava, o primeiro recusado nem chega ao banco.

const identificador = `${Date.now()}_${process.pid}`;
const prefixoCurso = `Curso Int ${identificador}`;

let coordenadorId;
let docenteId;
let outroDocenteId;
let tecnicoId;

const como = (id, perfil) => (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id, perfil })}`);
let comoCoordenacao;
let comoDocente;
let comoOutroDocente;

const turma = (extra = {}) => ({
  docente_id: docenteId,
  curso: `${prefixoCurso} Enfermagem`,
  disciplina: 'Anatomia',
  periodo: '2026.2',
  turma: 'A',
  qtd_alunos: 25,
  turno: 'NOITE',
  ...extra,
});

async function totalDeTurmasDoTeste() {
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM turmas WHERE curso LIKE ?', [
    `${prefixoCurso}%`,
  ]);
  return Number(total);
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const [coordenador] = await query(
    "SELECT id FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
  );
  if (!coordenador) throw new Error('Seed de Coordenação ausente');
  coordenadorId = coordenador.id;

  const criar = async (nome, perfil) =>
    (
      await query(
        `INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, 'hash-de-teste', ?)`,
        [
          nome,
          `${nome.replace(/\s/g, '_').toLowerCase()}_${identificador}@teste-turmas.serlabs`,
          perfil,
        ],
      )
    ).insertId;
  docenteId = await criar('Docente Turmas', 'DOCENTE');
  outroDocenteId = await criar('Outro Docente Turmas', 'DOCENTE');
  tecnicoId = await criar('Tecnico Turmas', 'TECNICO');

  comoCoordenacao = como(coordenadorId, 'COORDENACAO');
  comoDocente = como(docenteId, 'DOCENTE');
  comoOutroDocente = como(outroDocenteId, 'DOCENTE');
});

afterAll(async () => {
  await query('DELETE FROM turmas WHERE curso LIKE ?', [`${prefixoCurso}%`]);
  for (const id of [docenteId, outroDocenteId, tecnicoId].filter(Boolean)) {
    await query('DELETE FROM usuarios WHERE id = ?', [id]);
  }
  await pool.end();
});

describe('Integração: turmas no MySQL', () => {
  let turmaId;

  it('a Coordenação cria a turma e só o Docente dela a vê em /minhas', async () => {
    const res = await comoCoordenacao(request(app).post('/api/turmas'))
      .send(turma({ curso: `  ${prefixoCurso} Enfermagem  ` }))
      .expect(201);
    turmaId = res.body.data.id;

    expect(res.body.data).toMatchObject({
      docente_id: docenteId,
      curso: `${prefixoCurso} Enfermagem`,
      qtd_alunos: 25,
      turno: 'NOITE',
    });
    expect(Boolean(Number(res.body.data.ativo))).toBe(true);

    const minhas = await comoDocente(request(app).get('/api/turmas/minhas')).expect(200);
    expect(minhas.body.data.map((t) => t.id)).toContain(turmaId);

    const doOutro = await comoOutroDocente(request(app).get('/api/turmas/minhas')).expect(200);
    expect(doOutro.body.data.map((t) => t.id)).not.toContain(turmaId);
  });

  it('não cria turma para quem não é Docente nem para usuário que não existe', async () => {
    const antes = await totalDeTurmasDoTeste();

    await comoCoordenacao(request(app).post('/api/turmas'))
      .send(turma({ docente_id: tecnicoId }))
      .expect(400);
    await comoCoordenacao(request(app).post('/api/turmas'))
      .send(turma({ docente_id: 999_999_999 }))
      .expect(400);

    expect(await totalDeTurmasDoTeste()).toBe(antes);
  });

  it('grava os maiores valores que as colunas aceitam', async () => {
    const curso = `${prefixoCurso} `.padEnd(120, 'x');
    const res = await comoCoordenacao(request(app).post('/api/turmas'))
      .send(
        turma({
          curso,
          turma: 'T'.repeat(60),
          periodo: 'P'.repeat(30),
          dias_semana: 'D'.repeat(60),
          lider: 'L'.repeat(120),
          qtd_alunos: 65_535,
        }),
      )
      .expect(201);

    const [linha] = await query('SELECT curso, turma, qtd_alunos FROM turmas WHERE id = ?', [
      res.body.data.id,
    ]);
    expect(linha.curso).toBe(curso);
    expect(linha.turma).toHaveLength(60);
    expect(Number(linha.qtd_alunos)).toBe(65_535);
  });

  it.each([
    ['curso com 121 caracteres', { curso: `${prefixoCurso} `.padEnd(121, 'x') }],
    ['turma com 61 caracteres', { turma: 'T'.repeat(61) }],
    ['periodo com 31 caracteres', { periodo: 'P'.repeat(31) }],
    ['qtd_alunos acima do SMALLINT', { qtd_alunos: 65_536 }],
    ['disciplina que não é texto', { disciplina: 123 }],
    ['turno fora do ENUM', { turno: 'MADRUGADA' }],
  ])('recusa %s com 400, sem 500 do banco e sem gravar', async (_caso, extra) => {
    const antes = await totalDeTurmasDoTeste();

    const res = await comoCoordenacao(request(app).post('/api/turmas'))
      .send(turma(extra))
      .expect(400);

    expect(res.body.error).toEqual(expect.any(String));
    expect(await totalDeTurmasDoTeste()).toBe(antes);
  });

  it('edita a turma e mantém o ativo quando ele não vem no corpo', async () => {
    const res = await comoCoordenacao(request(app).put(`/api/turmas/${turmaId}`))
      .send(turma({ turma: 'B', qtd_alunos: 30 }))
      .expect(200);

    expect(res.body.data).toMatchObject({ id: turmaId, turma: 'B', qtd_alunos: 30 });
    const [linha] = await query('SELECT turma, ativo FROM turmas WHERE id = ?', [turmaId]);
    expect(linha.turma).toBe('B');
    expect(Boolean(Number(linha.ativo))).toBe(true);
  });

  it('responde 404 para turma que não existe e 400 para ID inválido', async () => {
    await comoCoordenacao(request(app).put('/api/turmas/999999999')).send(turma()).expect(404);
    await comoCoordenacao(request(app).put('/api/turmas/abc')).send(turma()).expect(400);
    await comoCoordenacao(request(app).delete('/api/turmas/abc')).expect(400);
  });

  it('remover desativa a turma, que some de /minhas mas continua no banco', async () => {
    await comoCoordenacao(request(app).delete(`/api/turmas/${turmaId}`)).expect(200);

    const [linha] = await query('SELECT ativo FROM turmas WHERE id = ?', [turmaId]);
    expect(Boolean(Number(linha.ativo))).toBe(false);

    const minhas = await comoDocente(request(app).get('/api/turmas/minhas')).expect(200);
    expect(minhas.body.data.map((t) => t.id)).not.toContain(turmaId);

    await comoCoordenacao(request(app).delete('/api/turmas/999999999')).expect(404);
  });
});
