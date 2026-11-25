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
  countActiveByPerfil: jest.fn(),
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
const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };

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

    it.each([[[]], [['MARKETING']], [['TERMOS_USO', 'OUTRO']]])(
      'rejeita lista de tipos vazia ou com tipo desconhecido (%j)',
      async (tipos) => {
        const res = await request(app)
          .post('/api/lgpd/consentimentos')
          .set('Authorization', bearer(DOCENTE))
          .send({ aceito: true, tipos })
          .expect(400);

        expect(res.body.error).toMatch(/tipos inválidos/);
        expect(lgpdModel.createConsentimento).not.toHaveBeenCalled();
      },
    );

    it('guarda só os 20 primeiros caracteres da versão e não repete tipo duplicado', async () => {
      lgpdModel.createConsentimento.mockImplementation(async (dados) => ({ id: 1, ...dados }));

      await request(app)
        .post('/api/lgpd/consentimentos')
        .set('Authorization', bearer(DOCENTE))
        .send({ aceito: true, tipos: ['TERMOS_USO', 'TERMOS_USO'], versao: 'v'.repeat(50) })
        .expect(201);

      expect(lgpdModel.createConsentimento).toHaveBeenCalledTimes(1);
      expect(lgpdModel.createConsentimento.mock.calls[0][0].versao).toHaveLength(20);
    });

    it('falha do banco vira 500 sem vazar detalhes', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      lgpdModel.createConsentimento.mockRejectedValue(new Error('ER_LOCK_DEADLOCK interno'));

      const res = await request(app)
        .post('/api/lgpd/consentimentos')
        .set('Authorization', bearer(DOCENTE))
        .send({ aceito: true })
        .expect(500);

      expect(JSON.stringify(res.body)).not.toMatch(/ER_LOCK|DEADLOCK/);
    });
  });

  describe('GET /api/lgpd/meus-dados', () => {
    it('responde 404 quando o titular não existe mais', async () => {
      userModel.findById.mockResolvedValueOnce(null);

      await request(app)
        .get('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .expect(404);
      expect(lgpdModel.findConsentimentosByUsuario).not.toHaveBeenCalled();
    });

    it('falha do banco vira 500', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      userModel.findById.mockRejectedValue(new Error('banco fora'));

      await request(app)
        .get('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .expect(500);
    });
  });

  describe('GET /api/lgpd/meus-dados com dados', () => {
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

    it.each([
      [{ confirmacao: true }, /senha_atual/],
      [{ senha_atual: 123, confirmacao: true }, /senha_atual/],
      [{ senha_atual: 'MinhaSenha123' }, /confirmacao/],
      [{ senha_atual: 'MinhaSenha123', confirmacao: 'true' }, /confirmacao/],
    ])('exige senha_atual em texto e confirmacao: true (%j)', async (corpo, mensagem) => {
      const res = await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .send(corpo)
        .expect(400);

      expect(res.body.error).toMatch(mensagem);
      expect(userModel.findPasswordHashById).not.toHaveBeenCalled();
      expect(lgpdModel.anonymizeUsuarioById).not.toHaveBeenCalled();
    });

    it('responde 404 quando a conta já foi anonimizada', async () => {
      userModel.findPasswordHashById.mockResolvedValueOnce(await bcrypt.hash('MinhaSenha123', 4));
      lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(false);

      await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .send({ senha_atual: 'MinhaSenha123', confirmacao: true })
        .expect(404);
    });

    it('bloqueia com 409 quando for a única conta de Coordenação ativa', async () => {
      userModel.findActiveById.mockResolvedValue({
        id: 1,
        perfil: 'COORDENACAO',
        area_id: null,
        ativo: 1,
        must_change_password: 0,
      });
      userModel.findPasswordHashById.mockResolvedValueOnce(await bcrypt.hash('MinhaSenha123', 4));
      const err = new Error(
        'Não é possível anonimizar a única conta de Coordenação ativa da unidade.',
      );
      err.code = 'ULTIMA_COORDENACAO';
      lgpdModel.anonymizeUsuarioById.mockRejectedValueOnce(err);

      const res = await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(COORDENACAO))
        .send({ senha_atual: 'MinhaSenha123', confirmacao: true });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/única conta de Coordenação ativa/i);
    });

    it('permite anonimizar Coordenação quando há outra conta de Coordenação ativa', async () => {
      userModel.findActiveById.mockResolvedValue({
        id: 1,
        perfil: 'COORDENACAO',
        area_id: null,
        ativo: 1,
        must_change_password: 0,
      });
      userModel.findPasswordHashById.mockResolvedValueOnce(await bcrypt.hash('MinhaSenha123', 4));
      userModel.countActiveByPerfil.mockResolvedValueOnce(2);
      lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(true);

      const res = await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(COORDENACAO))
        .send({ senha_atual: 'MinhaSenha123', confirmacao: true });

      expect(res.status).toBe(200);
      expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(1, expect.any(String));
    });

    it('falha do banco vira 500', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      userModel.findPasswordHashById.mockRejectedValue(new Error('banco fora'));

      await request(app)
        .delete('/api/lgpd/meus-dados')
        .set('Authorization', bearer(DOCENTE))
        .send({ senha_atual: 'MinhaSenha123', confirmacao: true })
        .expect(500);
    });
  });
});
