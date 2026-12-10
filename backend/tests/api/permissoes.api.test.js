import { readFileSync, readdirSync } from 'node:fs';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

// Matriz de permissões de toda a API: para cada rota, quem pode chamar.
//
// O banco fica desligado: só a consulta do usuário logado (feita pelo authMiddleware) responde.
// Qualquer outra consulta lança erro, então uma rota que deixe passar quem não devia nunca
// chega a tocar em dados de verdade, e o teste olha só para a barreira de acesso (401/403).
//
// As rotas são lidas dos arquivos em src/routes/. Rota nova que não estiver na tabela abaixo
// quebra o teste: quem cria a rota precisa dizer aqui quem pode acessá-la.

const DOCENTE = { id: 3, perfil: 'DOCENTE' };
const TECNICO = { id: 2, perfil: 'TECNICO' };
const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const ADMIN = { id: 4, perfil: 'ADMIN' };
const PERFIS = [DOCENTE, TECNICO, COORDENACAO, ADMIN];
// Mesma pessoa de cada perfil, mas ainda com a senha temporária.
const PENDENTE_OFFSET = 100;

const PUBLICA = 'publica';
const LOGADO = 'logado';
// Liberada também para quem ainda não trocou a senha temporária.
const LOGADO_COM_SENHA_PENDENTE = 'logado-com-senha-pendente';

const MATRIZ = {
  'GET /api/health': PUBLICA,
  'POST /api/users/login': PUBLICA,
  'POST /api/users/logout': LOGADO_COM_SENHA_PENDENTE,
  'POST /api/users/esqueci-senha': PUBLICA,
  'POST /api/users/redefinir-senha': PUBLICA,
  'POST /api/users': ['COORDENACAO', 'ADMIN'],
  'GET /api/users': ['COORDENACAO', 'ADMIN'],
  'POST /api/users/import': ['COORDENACAO', 'ADMIN'],
  'PUT /api/users/me': LOGADO,
  'PUT /api/users/me/password': LOGADO_COM_SENHA_PENDENTE,
  'GET /api/users/:id': LOGADO, // o próprio usuário, Coordenação ou Admin (testado à parte)
  'PUT /api/users/:id': ['COORDENACAO', 'ADMIN'],
  'DELETE /api/users/:id': ['COORDENACAO', 'ADMIN'],
  'PATCH /api/users/:id/reativar': ['COORDENACAO', 'ADMIN'],

  'GET /api/areas': LOGADO,

  'GET /api/unidades/minhas': LOGADO,
  'GET /api/unidades': ['COORDENACAO', 'ADMIN'],
  'POST /api/unidades': ['ADMIN'],
  'GET /api/unidades/:id': ['COORDENACAO', 'ADMIN'],
  'PUT /api/unidades/:id': ['ADMIN'],
  'GET /api/unidades/:id/vinculos': ['COORDENACAO', 'ADMIN'],
  'POST /api/unidades/:id/vinculos': ['COORDENACAO', 'ADMIN'],
  'PUT /api/unidades/:id/vinculos/:usuarioId': ['COORDENACAO', 'ADMIN'],
  'DELETE /api/unidades/:id/vinculos/:usuarioId': ['COORDENACAO', 'ADMIN'],

  'GET /api/instituicoes': ['ADMIN'],
  'POST /api/instituicoes': ['ADMIN'],
  'GET /api/instituicoes/:id': ['ADMIN'],
  'PUT /api/instituicoes/:id': ['ADMIN'],

  'GET /api/auditoria': ['COORDENACAO', 'ADMIN'],
  'GET /api/auditoria/export': ['COORDENACAO', 'ADMIN'],

  'POST /api/laboratorios': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'GET /api/laboratorios': LOGADO,
  'GET /api/laboratorios/status-ao-vivo': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'GET /api/laboratorios/:id': LOGADO,
  'GET /api/laboratorios/:id/disponibilidade': LOGADO,
  'GET /api/laboratorios/:id/dashboard': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'PUT /api/laboratorios/:id': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'DELETE /api/laboratorios/:id': ['COORDENACAO', 'ADMIN'],
  'PATCH /api/laboratorios/:id/reativar': ['COORDENACAO', 'ADMIN'],
  'GET /api/laboratorios/:id/foto': PUBLICA, // usada direto em <img>, sem token
  'POST /api/laboratorios/:id/foto': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'DELETE /api/laboratorios/:id/foto': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'GET /api/laboratorios/:id/equipamentos': LOGADO,
  'POST /api/laboratorios/:id/equipamentos': ['TECNICO', 'COORDENACAO', 'ADMIN'],

  'GET /api/equipamentos': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'PUT /api/equipamentos/:id': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'DELETE /api/equipamentos/:id': ['TECNICO', 'COORDENACAO', 'ADMIN'],

  'POST /api/reservations': ['DOCENTE', 'TECNICO', 'COORDENACAO'],
  'GET /api/reservations': ['TECNICO', 'COORDENACAO', 'ADMIN'],
  'GET /api/reservations/mine': ['DOCENTE'],
  'GET /api/reservations/codigo/:codigo': LOGADO,
  'GET /api/reservations/:id/pap': LOGADO,
  'GET /api/reservations/:id': LOGADO,
  'PATCH /api/reservations/:id/approve': ['TECNICO', 'COORDENACAO'],
  'PATCH /api/reservations/:id/reject': ['TECNICO', 'COORDENACAO'],
  'PATCH /api/reservations/:id/cancel': ['DOCENTE', 'TECNICO', 'COORDENACAO'],

  'POST /api/reserva-blocos/:id/inicio': LOGADO,
  'POST /api/reserva-blocos/:id/fim': LOGADO,

  'POST /api/trocas': ['DOCENTE'],
  'GET /api/trocas': ['DOCENTE'],
  'PATCH /api/trocas/:id': ['DOCENTE'],
  'POST /api/feedbacks': LOGADO,

  'GET /api/turmas/minhas': ['DOCENTE', 'TECNICO', 'COORDENACAO'],
  'GET /api/turmas': ['COORDENACAO', 'ADMIN'],
  'POST /api/turmas': ['COORDENACAO', 'ADMIN'],
  'POST /api/turmas/import': ['COORDENACAO', 'ADMIN'],
  'PUT /api/turmas/:id': ['COORDENACAO', 'ADMIN'],
  'DELETE /api/turmas/:id': ['COORDENACAO', 'ADMIN'],

  'GET /api/relatorios/ocupacao': ['COORDENACAO', 'ADMIN'],
  'GET /api/relatorios/metricas': ['COORDENACAO', 'ADMIN'],
  'GET /api/relatorios/exportar': ['COORDENACAO', 'ADMIN'],
  'GET /api/relatorios/completo': ['COORDENACAO', 'ADMIN'],
  'GET /api/relatorios/exportar-pdf': ['COORDENACAO', 'ADMIN'],

  'POST /api/lgpd/consentimentos': LOGADO_COM_SENHA_PENDENTE,
  'GET /api/lgpd/meus-dados': LOGADO,
  'DELETE /api/lgpd/meus-dados': LOGADO,

  'GET /api/notificacoes': LOGADO,
  'PATCH /api/notificacoes/marcar-todas-lidas': LOGADO,
  'PATCH /api/notificacoes/:id': LOGADO,
};

const BANCO_DESLIGADO = 'banco desligado no teste de permissões';

jest.unstable_mockModule('../../src/config/db.js', () => {
  const query = jest.fn();
  const withTransaction = jest.fn();
  return { query, withTransaction, default: { query, execute: query, end: jest.fn() } };
});

const db = await import('../../src/config/db.js');
const { default: app } = await import('../../src/app.js');

function usuarioDoBanco(id) {
  const pendente = id > PENDENTE_OFFSET;
  const base = PERFIS.find((perfil) => perfil.id === (pendente ? id - PENDENTE_OFFSET : id));
  if (!base) return null;
  return {
    id,
    unidade_id: 1,
    perfil: base.perfil,
    area_id: 1,
    timezone: 'America/Maceio',
    vinculo_ativo: 1,
    ativo: 1,
    must_change_password: pendente ? 1 : 0,
  };
}

beforeEach(() => {
  db.query.mockImplementation(async (sql, params = []) => {
    if (/FROM usuarios WHERE id = \? LIMIT 1/.test(sql) && /must_change_password/.test(sql)) {
      const usuario = usuarioDoBanco(Number(params[0]));
      return usuario ? [usuario] : [];
    }
    throw new Error(BANCO_DESLIGADO);
  });
  db.withTransaction.mockRejectedValue(new Error(BANCO_DESLIGADO));
  // O handler central registra os 500 do banco desligado; aqui eles são esperados.
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

// Lê `app.use('/api/...', xRoutes)` do app.js e `router.metodo('/caminho'` de cada arquivo de rotas.
function rotasDeclaradas() {
  const raiz = new URL('../../src/', import.meta.url);
  const appJs = readFileSync(new URL('app.js', raiz), 'utf8');
  const imports = Object.fromEntries(
    [...appJs.matchAll(/import\s+(\w+)\s+from\s+'\.\/routes\/([\w.]+)'/g)].map(([, nome, arq]) => [
      nome,
      arq,
    ]),
  );
  const montagens = [...appJs.matchAll(/app\.use\('(\/api[^']*)',\s*(\w+)\)/g)];
  const arquivosMontados = new Set();
  const rotas = [];

  for (const [, prefixo, nome] of montagens) {
    const arquivo = imports[nome];
    if (!arquivo) continue;
    arquivosMontados.add(arquivo);
    const fonte = readFileSync(new URL(`routes/${arquivo}`, raiz), 'utf8');
    for (const [, metodo, caminho] of fonte.matchAll(
      /router\.(get|post|put|patch|delete)\(\s*'([^']+)'/g,
    )) {
      const completo = caminho === '/' ? prefixo : `${prefixo}${caminho}`;
      rotas.push(`${metodo.toUpperCase()} ${completo}`);
    }
  }

  const arquivosDeRota = readdirSync(new URL('routes/', raiz)).filter((f) => f.endsWith('.js'));
  return { rotas, arquivosDeRota, arquivosMontados };
}

const OUTRO_ID = 50;

function caminhoConcreto(rota, usuarioId) {
  // Em GET /users/:id o :id é o de quem chama, para a regra "o próprio usuário" não interferir.
  // Nas outras rotas é outro registro (a Coordenação, por exemplo, não pode desativar a si mesma).
  const id = rota === 'GET /api/users/:id' ? usuarioId : OUTRO_ID;
  return rota
    .split(' ')[1]
    .replace(':id', String(id))
    .replace(':usuarioId', '60')
    .replace(':codigo', 'SAU-2026-00001');
}

function chamar(rota, claims) {
  const metodo = rota.split(' ')[0].toLowerCase();
  const req = request(app)[metodo](caminhoConcreto(rota, claims?.id ?? 1));
  return claims ? req.set('Authorization', bearer(claims)) : req;
}

const ROTAS = Object.keys(MATRIZ);
const ROTAS_PROTEGIDAS = ROTAS.filter((rota) => MATRIZ[rota] !== PUBLICA);
const casosPorPerfil = (filtro) =>
  ROTAS.flatMap((rota) =>
    PERFIS.filter((p) => filtro(MATRIZ[rota], p)).map((p) => [rota, p.perfil, p]),
  );

describe('Matriz de permissões da API', () => {
  it('toda rota registrada no app está na matriz, e a matriz não tem rota que não existe', () => {
    const { rotas, arquivosDeRota, arquivosMontados } = rotasDeclaradas();

    expect(rotas.length).toBeGreaterThan(0);
    expect([...rotas].sort()).toEqual([...ROTAS].sort());
    // Arquivo de rotas criado mas não montado no app.js também é sinal de erro.
    expect([...arquivosMontados].sort()).toEqual([...arquivosDeRota].sort());
  });

  it.each(ROTAS_PROTEGIDAS)('%s responde 401 sem token', async (rota) => {
    await chamar(rota, null).expect(401);
  });

  it.each(ROTAS_PROTEGIDAS)(
    '%s responde 401 com token assinado por outro segredo',
    async (rota) => {
      const forjado = jwt.sign({ id: 1, perfil: 'COORDENACAO' }, 'outro-segredo');
      await chamar(rota, null).set('Authorization', `Bearer ${forjado}`).expect(401);
    },
  );

  it.each(casosPorPerfil((acesso, p) => Array.isArray(acesso) && !acesso.includes(p.perfil)))(
    '%s nega (403) ao perfil %s',
    async (rota, _perfil, claims) => {
      await chamar(rota, claims).expect(403);
      // A recusa vem antes de qualquer consulta além da do próprio usuário.
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(db.withTransaction).not.toHaveBeenCalled();
    },
  );

  it.each(
    casosPorPerfil(
      (acesso, p) => acesso !== PUBLICA && (!Array.isArray(acesso) || acesso.includes(p.perfil)),
    ),
  )('%s deixa passar o perfil %s', async (rota, _perfil, claims) => {
    const res = await chamar(rota, claims);
    expect([401, 403]).not.toContain(res.status);
  });

  it('o perfil vem do banco, não do token: token dizendo COORDENACAO de um Docente é barrado', async () => {
    await request(app)
      .get('/api/users')
      .set('Authorization', bearer({ id: DOCENTE.id, perfil: 'COORDENACAO' }))
      .expect(403);
  });

  it('usuário que não existe mais no banco é barrado mesmo com token válido', async () => {
    await request(app)
      .get('/api/areas')
      .set('Authorization', bearer({ id: 999, perfil: 'COORDENACAO' }))
      .expect(401);
  });

  it('GET /api/users/:id de outra pessoa só para a Coordenação', async () => {
    await request(app)
      .get(`/api/users/${TECNICO.id}`)
      .set('Authorization', bearer(DOCENTE))
      .expect(403);
    await request(app)
      .get(`/api/users/${DOCENTE.id}`)
      .set('Authorization', bearer(TECNICO))
      .expect(403);
  });

  describe('senha temporária ainda não trocada', () => {
    const pendente = (p) => ({ id: p.id + PENDENTE_OFFSET, perfil: p.perfil });

    it.each(ROTAS.filter((rota) => MATRIZ[rota] === LOGADO || Array.isArray(MATRIZ[rota])))(
      '%s responde 403 PASSWORD_CHANGE_REQUIRED',
      async (rota) => {
        // Usa um perfil que teria acesso à rota, para a única barreira ser a senha pendente.
        const acesso = MATRIZ[rota];
        const perfil = Array.isArray(acesso)
          ? PERFIS.find((p) => acesso.includes(p.perfil))
          : COORDENACAO;
        const res = await chamar(rota, pendente(perfil));

        expect(res.status).toBe(403);
        expect(res.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
      },
    );

    it.each(ROTAS.filter((rota) => MATRIZ[rota] === LOGADO_COM_SENHA_PENDENTE))(
      '%s continua liberada',
      async (rota) => {
        const res = await chamar(rota, pendente(DOCENTE));
        expect([401, 403]).not.toContain(res.status);
      },
    );
  });
});
