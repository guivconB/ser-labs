import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildUser } from '../helpers/factories.js';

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
}));

jest.unstable_mockModule('../../src/models/lgpdModel.js', () => ({
  createConsentimento: jest.fn(),
  findConsentimentosByUsuario: jest.fn(),
  findResumoTratamentoByUsuario: jest.fn(),
  anonymizeUsuarioById: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const lgpdModel = await import('../../src/models/lgpdModel.js');
const { default: app } = await import('../../src/app.js');

const DOCENTE = { id: 3, perfil: 'DOCENTE' };

beforeEach(() => {
  jest.clearAllMocks();
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    perfil: 'DOCENTE',
    area_id: null,
    ativo: 1,
    must_change_password: 0,
  }));
});

describe('API /api/lgpd', () => {
  describe('POST /api/lgpd/consentimentos', () => {
    it('registra consentimento explícito mesmo com must_change_password=1', async () => {
      userModel.findActiveById.mockResolvedValueOnce({
        id: 3,
        perfil: 'DOCENTE',
        area_id: null,
        ativo: 1,
        must_change_password: 1,
      });
      lgpdModel.createConsentimento
        .mockResolvedValueOnce({
          id: 1,
          usuario_id: 3,
          tipo: 'TERMOS_USO',
          versao: '1.0',
          aceito: 1,
          aceito_em: '2026-11-12T12:00:00.000Z',
        })
        .mockResolvedValueOnce({
          id: 2,
          usuario_id: 3,
          tipo: 'POLITICA_PRIVACIDADE',
          versao: '1.0',
          aceito: 1,
          aceito_em: '2026-11-12T12:00:00.000Z',
        });

      const res = await request(app)
        .post('/api/lgpd/consentimentos')
        .set('Authorization', bearer(DOCENTE))
        .send({ aceito: true, versao: '1.0' });

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveLength(2);
      expect(lgpdModel.createConsentimento).toHaveBeenCalledTimes(2);
    });

    it('rejeita quando aceito não for true', async () => {
      const res = await request(app)
        .post('/api/lgpd/consentimentos')
        .set('Authorization', bearer(DOCENTE))
        .send({ aceito: false });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/lgpd/meus-dados', () => {
    it('retorna os dados do titular, consentimentos e resumo de tratamento', async () => {
      const user = buildUser({ id: 3, perfil: 'DOCENTE' });
      userModel.findById.mockResolvedValueOnce(user);
      lgpdModel.findConsentimentosByUsuario.mockResolvedValueOnce([
        { id: 1, tipo: 'TERMOS_USO', versao: '1.0', aceito: 1, aceito_em: '2026-11-12T10:00:00Z' },
      ]);
      lgpdModel.findResumoTratamentoByUsuario.mockResolvedValueOnce({
        reservas: 2,
        turmas: 1,
        feedbacks: 0,
        ocorrencias: 0,
      });

      const res = await request(app)
        .get('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE));

      expect(res.status).toBe(200);
      expect(res.body.data.titular.id).toBe(3);
      expect(res.body.data.consentimentos).toHaveLength(1);
      expect(res.body.data.resumo_tratamento.reservas).toBe(2);
    });
  });

  describe('DELETE /api/lgpd/meus-dados', () => {
    it('anonimiza a conta quando senha_atual e confirmacao são válidas', async () => {
      const hash = await bcrypt.hash('MinhaSenha123', 10);
      userModel.findPasswordHashById.mockResolvedValueOnce(hash);
      lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(true);

      const res = await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .send({ senha_atual: 'MinhaSenha123', confirmacao: true });

      expect(res.status).toBe(200);
      expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(3, expect.any(String));
    });

    it('retorna 400 quando senha_atual está incorreta', async () => {
      const hash = await bcrypt.hash('OutraSenha123', 10);
      userModel.findPasswordHashById.mockResolvedValueOnce(hash);

      const res = await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .send({ senha_atual: 'SenhaErrada', confirmacao: true });

      expect(res.status).toBe(400);
      expect(lgpdModel.anonymizeUsuarioById).not.toHaveBeenCalled();
    });
  });
});
