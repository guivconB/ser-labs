import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

const executeMock = jest.fn();

jest.unstable_mockModule('../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(async (work) => work({ execute: executeMock })),
  default: {},
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  findActiveById: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  findPasswordHashById: jest.fn(),
  updatePasswordById: jest.fn(),
  countActiveByPerfil: jest.fn(),
}));

const { withTransaction } = await import('../../src/config/db.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

describe('API DELETE /api/lgpd/meus-dados x audit_logs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    withTransaction.mockImplementation(async (work) => work({ execute: executeMock }));
  });

  it('limpa dados pessoais de audit_logs do titular na mesma transação sem tocar em outras pessoas', async () => {
    const titularId = 3;
    const outroUsuarioId = 99;
    const hash = await bcrypt.hash('MinhaSenha123', 4);

    userModel.findActiveById.mockResolvedValue({
      id: titularId,
      perfil: 'DOCENTE',
      area_id: null,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);

    const auditLogs = [
      {
        id: 1,
        unidade_id: 1,
        usuario_id: 1,
        acao: 'CREATE_USER',
        entidade: 'usuarios',
        entidade_id: titularId,
        detalhes: {
          perfil: 'DOCENTE',
          email: 'titular@serlabs.edu.br',
          nome: 'Titular',
          matricula: 'DOC-03',
        },
        criado_em: '2026-11-29 10:00:00',
      },
      {
        id: 2,
        unidade_id: 1,
        usuario_id: 1,
        acao: 'CREATE_USER',
        entidade: 'usuarios',
        entidade_id: outroUsuarioId,
        detalhes: {
          perfil: 'DOCENTE',
          email: 'outro@serlabs.edu.br',
        },
        criado_em: '2026-11-29 10:05:00',
      },
      {
        id: 3,
        unidade_id: 1,
        usuario_id: 2,
        acao: 'APPROVE_RESERVATION',
        entidade: 'reservas',
        entidade_id: titularId,
        detalhes: { justificativa: 'Reserva aprovada' },
        criado_em: '2026-11-29 11:00:00',
      },
    ];

    executeMock.mockImplementation(async (sql, params) => {
      if (/FROM usuarios\s+WHERE id = \?\s+FOR UPDATE/.test(sql)) {
        return [
          [{ id: titularId, unidade_id: 1, perfil: 'DOCENTE', ativo: 1, anonimizado_em: null }],
        ];
      }
      if (/FROM usuario_unidades uu/.test(sql)) {
        return [[]];
      }
      if (/UPDATE usuarios/.test(sql)) {
        return [{ affectedRows: 1 }];
      }
      if (/UPDATE audit_logs/.test(sql)) {
        const [targetId] = params;
        const paths = [...sql.matchAll(/'\$\.([a-z_]+)'/g)].map((m) => m[1]);
        for (const row of auditLogs) {
          if (row.entidade === 'usuarios' && row.entidade_id === targetId && row.detalhes != null) {
            const nextDetalhes = { ...row.detalhes };
            for (const key of paths) {
              delete nextDetalhes[key];
            }
            row.detalhes = nextDetalhes;
          }
        }
        return [{ affectedRows: 1 }];
      }
      return [{}];
    });

    const res = await request(app)
      .delete('/api/lgpd/meus-dados')
      .set('Authorization', bearer({ id: titularId, perfil: 'DOCENTE' }))
      .send({ senha_atual: 'MinhaSenha123', confirmacao: true })
      .expect(200);

    expect(res.body.message).toMatch(/anonimizados/i);
    expect(withTransaction).toHaveBeenCalledTimes(1);

    // Registro do titular: mantém acao, datas, IDs e perfil; remove dados pessoais.
    expect(auditLogs[0]).toEqual({
      id: 1,
      unidade_id: 1,
      usuario_id: 1,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidade_id: titularId,
      detalhes: { perfil: 'DOCENTE' },
      criado_em: '2026-11-29 10:00:00',
    });

    // Registro de outra pessoa: intocado.
    expect(auditLogs[1].detalhes).toEqual({
      perfil: 'DOCENTE',
      email: 'outro@serlabs.edu.br',
    });

    // Registro de outra entidade com o mesmo ID: intocado.
    expect(auditLogs[2].detalhes).toEqual({
      justificativa: 'Reserva aprovada',
    });
  });
});
