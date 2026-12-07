import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// GET /api/auditoria contra o MySQL real (#37): escopo por unidade, ocultação do ADMIN,
// "Usuário anonimizado", filtros e paginação. Os testes de API cobrem o controller com mock;
// aqui é a query do auditLogModel.findPaginated que é exercitada de verdade.

const identificador = `${Date.now()}_${process.pid}`;
const DOMINIO = `@teste-auditoria-${identificador}.serlabs`;
const acao = (tag) => `AUDINT_${tag}_${identificador}`.toUpperCase().slice(0, 60);

let unidadeOutraId;
let coordId;
let adminId;
let docenteId;
let anonimizadoId;

async function criarUsuario(nome, perfil, { anonimizado = false } = {}) {
  const res = await query(
    `INSERT INTO usuarios (unidade_id, nome, email, senha_hash, perfil, anonimizado_em)
     VALUES (1, ?, ?, 'hash-de-teste', ?, ?)`,
    [
      nome,
      `${nome.toLowerCase().replace(/\s+/g, '_')}${DOMINIO}`,
      perfil,
      anonimizado ? new Date() : null,
    ],
  );
  if (perfil !== 'ADMIN') {
    await query(
      `INSERT INTO usuario_unidades (usuario_id, unidade_id, perfil, padrao, ativo)
       VALUES (?, 1, ?, TRUE, TRUE)`,
      [res.insertId, perfil],
    );
  }
  return res.insertId;
}

async function registrar({
  unidadeId = 1,
  usuarioId,
  perfil = null,
  resultado = 'SUCESSO',
  tag,
  entidade = 'auditint',
  entidadeId = null,
}) {
  await query(
    `INSERT INTO audit_logs (unidade_id, usuario_id, perfil, acao, resultado, entidade, entidade_id, detalhes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      unidadeId,
      usuarioId,
      perfil,
      acao(tag),
      resultado,
      entidade,
      entidadeId,
      JSON.stringify({ perfil: 'DOCENTE' }),
    ],
  );
}

const consultar = (id, perfil, params = {}, unidadeHeader) => {
  const req = request(app)
    .get('/api/auditoria')
    .query(params)
    .set('Authorization', `Bearer ${tokenFor({ id, perfil })}`);
  return unidadeHeader ? req.set('X-Unidade-Id', String(unidadeHeader)) : req;
};

async function limpar() {
  await query('DELETE FROM audit_logs WHERE acao LIKE ?', [
    `AUDINT\\_%\\_${identificador}`.toUpperCase(),
  ]);
  await query('DELETE FROM usuarios WHERE email LIKE ?', [`%${DOMINIO}`]);
  if (unidadeOutraId) await query('DELETE FROM unidades WHERE id = ?', [unidadeOutraId]);
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const unidade = await query(
    `INSERT INTO unidades (instituicao_id, codigo, nome, cidade, uf)
     VALUES (1, ?, 'Unidade Auditoria', 'Recife', 'PE')`,
    [`AUD${identificador}`.slice(0, 30)],
  );
  unidadeOutraId = unidade.insertId;

  coordId = await criarUsuario('Coord Auditoria', 'COORDENACAO');
  docenteId = await criarUsuario('Docente Auditoria', 'DOCENTE');
  anonimizadoId = await criarUsuario('Anonimizado Auditoria', 'DOCENTE', { anonimizado: true });
  adminId = await criarUsuario('Admin Auditoria', 'ADMIN');

  await registrar({ usuarioId: coordId, perfil: 'COORDENACAO', tag: 'PROPRIA' });
  await registrar({
    unidadeId: unidadeOutraId,
    usuarioId: coordId,
    perfil: 'COORDENACAO',
    tag: 'OUTRA',
  });
  await registrar({ usuarioId: adminId, perfil: 'ADMIN', tag: 'AUTOR_ADMIN' });
  await registrar({
    usuarioId: coordId,
    perfil: 'COORDENACAO',
    tag: 'ALVO_ADMIN',
    entidade: 'usuarios',
    entidadeId: adminId,
  });
  await registrar({ usuarioId: anonimizadoId, perfil: 'DOCENTE', tag: 'ANONIMO' });
  await registrar({
    usuarioId: docenteId,
    perfil: 'DOCENTE',
    resultado: 'FALHA',
    tag: 'FALHA_DOC',
    entidade: 'autenticacao',
  });
  for (let i = 0; i < 3; i += 1) {
    await registrar({ usuarioId: docenteId, perfil: 'DOCENTE', tag: 'PAGINA' });
  }
});

afterAll(async () => {
  await limpar();
  await pool.end();
});

describe('Integração: GET /api/auditoria (#37)', () => {
  it('nega acesso ao Docente', async () => {
    const res = await consultar(docenteId, 'DOCENTE');
    expect(res.status).toBe(403);
  });

  it('Coordenação vê só as próprias unidades e recebe 403 ao pedir outra', async () => {
    const propria = await consultar(coordId, 'COORDENACAO', { acao: acao('PROPRIA') });
    expect(propria.status).toBe(200);
    expect(propria.body.data).toHaveLength(1);
    expect(propria.body.data[0]).toMatchObject({
      unidade_id: 1,
      usuario_id: coordId,
      usuario_nome: 'Coord Auditoria',
      detalhes: { perfil: 'DOCENTE' },
    });

    const outra = await consultar(coordId, 'COORDENACAO', { acao: acao('OUTRA') });
    expect(outra.status).toBe(200);
    expect(outra.body.data).toHaveLength(0);

    const pedida = await consultar(coordId, 'COORDENACAO', { unidade_id: unidadeOutraId });
    expect(pedida.status).toBe(403);
  });

  it('oculta da Coordenação o ADMIN como autor e como alvo, e o ADMIN vê tudo', async () => {
    for (const tag of ['AUTOR_ADMIN', 'ALVO_ADMIN']) {
      const coord = await consultar(coordId, 'COORDENACAO', { acao: acao(tag) });
      expect(coord.status).toBe(200);
      expect(coord.body.data).toHaveLength(0);

      const admin = await consultar(adminId, 'ADMIN', { acao: acao(tag) });
      expect(admin.status).toBe(200);
      expect(admin.body.data).toHaveLength(1);
    }
  });

  it('ADMIN filtra pela unidade do header X-Unidade-Id', async () => {
    const res = await consultar(adminId, 'ADMIN', { acao: acao('OUTRA') }, unidadeOutraId);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].unidade_id).toBe(unidadeOutraId);

    const naUnidade1 = await consultar(adminId, 'ADMIN', { acao: acao('OUTRA') }, 1);
    expect(naUnidade1.body.data).toHaveLength(0);
  });

  it('mostra "Usuário anonimizado" no lugar do nome do autor anonimizado', async () => {
    const res = await consultar(coordId, 'COORDENACAO', { acao: acao('ANONIMO') });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].usuario_nome).toBe('Usuário anonimizado');
  });

  it('filtra por usuário e pagina do mais recente para o mais antigo', async () => {
    const pagina1 = await consultar(coordId, 'COORDENACAO', {
      acao: acao('PAGINA'),
      usuario_id: docenteId,
      limit: 2,
      page: 1,
    });
    expect(pagina1.status).toBe(200);
    expect(pagina1.body.data).toHaveLength(2);
    expect(pagina1.body.pagination).toEqual({ page: 1, limit: 2, total: 3, total_pages: 2 });

    const pagina2 = await consultar(coordId, 'COORDENACAO', {
      acao: acao('PAGINA'),
      usuario_id: docenteId,
      limit: 2,
      page: 2,
    });
    expect(pagina2.body.data).toHaveLength(1);

    const ids = [...pagina1.body.data, ...pagina2.body.data].map((r) => r.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));

    const outroUsuario = await consultar(coordId, 'COORDENACAO', {
      acao: acao('PAGINA'),
      usuario_id: coordId,
    });
    expect(outroUsuario.body.data).toHaveLength(0);
  });

  it('filtra por resultado, devolve perfil e criado_em_local e exporta CSV (#40)', async () => {
    const falha = await consultar(coordId, 'COORDENACAO', {
      acao: acao('FALHA_DOC'),
      resultado: 'FALHA',
    });
    expect(falha.status).toBe(200);
    expect(falha.body.data).toHaveLength(1);
    expect(falha.body.data[0]).toMatchObject({
      usuario_perfil: 'DOCENTE',
      resultado: 'FALHA',
    });
    expect(typeof falha.body.data[0].criado_em_local).toBe('string');

    const sucesso = await consultar(coordId, 'COORDENACAO', {
      acao: acao('FALHA_DOC'),
      resultado: 'SUCESSO',
    });
    expect(sucesso.body.data).toHaveLength(0);

    const csvRes = await request(app)
      .get('/api/auditoria/export')
      .query({ acao: acao('FALHA_DOC'), resultado: 'FALHA' })
      .set('Authorization', `Bearer ${tokenFor({ id: coordId, perfil: 'COORDENACAO' })}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('Docente Auditoria');
    expect(csvRes.text).toContain('FALHA');

    await query('DELETE FROM audit_logs WHERE usuario_id = ? AND acao = ?', [
      coordId,
      'EXPORT_AUDITORIA_CSV',
    ]);
  });
});
