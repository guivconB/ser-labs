import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

const executeMock = jest.fn();

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(async (work) => work({ execute: executeMock })),
  default: {},
}));

const { query, withTransaction } = await import('../../../src/config/db.js');
const lgpdModel = await import('../../../src/models/lgpdModel.js');

describe('lgpdModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    withTransaction.mockImplementation(async (work) => work({ execute: executeMock }));
  });

  describe('createConsentimento', () => {
    it('insere o consentimento e retorna o registro criado', async () => {
      const registro = {
        id: 10,
        usuario_id: 5,
        tipo: 'TERMOS_USO',
        versao: '1.0',
        aceito: 1,
        aceito_em: '2026-11-12T12:00:00.000Z',
      };
      query.mockResolvedValueOnce({ insertId: 10 }).mockResolvedValueOnce([registro]);

      const result = await lgpdModel.createConsentimento({
        usuario_id: 5,
        tipo: 'TERMOS_USO',
        versao: '1.0',
        aceito: true,
        ip_origem: '127.0.0.1',
        user_agent: 'Mozilla/5.0',
      });

      expect(query.mock.calls[0][0]).toMatch(/INSERT INTO consentimentos_lgpd/);
      expect(query.mock.calls[0][1]).toEqual([
        5,
        'TERMOS_USO',
        '1.0',
        true,
        '127.0.0.1',
        'Mozilla/5.0',
      ]);
      expect(result).toEqual(registro);
    });
  });

  describe('findResumoTratamentoByUsuario', () => {
    it('retorna os totais de registros vinculados ao titular', async () => {
      query
        .mockResolvedValueOnce([{ total: 3 }])
        .mockResolvedValueOnce([{ total: 2 }])
        .mockResolvedValueOnce([{ total: 4 }])
        .mockResolvedValueOnce([{ total: 1 }]);

      const resumo = await lgpdModel.findResumoTratamentoByUsuario(7);

      expect(resumo).toEqual({
        reservas: 3,
        turmas: 2,
        feedbacks: 4,
        ocorrencias: 1,
      });
    });
  });

  describe('anonymizeUsuarioById', () => {
    it('anonimiza o usuário não-coordenação, remove tokens e libera as reservas futuras em transação', async () => {
      executeMock
        .mockResolvedValueOnce([
          [{ id: 9, unidade_id: 1, perfil: 'DOCENTE', ativo: 1, anonimizado_em: null }],
        ])
        .mockResolvedValueOnce([[]]) // coordUnits em usuario_unidades
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE usuarios
        .mockResolvedValue([{}]);
      const agora = DateTime.fromISO('2026-11-17T10:30:00', { zone: 'America/Maceio' });

      const ok = await lgpdModel.anonymizeUsuarioById(9, 'hash_inutilizavel', agora);

      expect(ok).toBe(true);
      expect(executeMock).toHaveBeenCalledTimes(7);
      expect(executeMock.mock.calls[0][0]).toMatch(/FROM usuarios\s+WHERE id = \?\s+FOR UPDATE/);
      expect(executeMock.mock.calls[2][0]).toMatch(/UPDATE usuarios/);
      expect(executeMock.mock.calls[2][1]).toEqual(['hash_inutilizavel', 9]);
      expect(executeMock.mock.calls[3][0]).toMatch(/DELETE FROM tokens_redefinicao_senha/);
      expect(executeMock.mock.calls[3][1]).toEqual([9]);

      // Limpa dados pessoais legados em audit_logs apenas para o titular, mantendo trilha.
      expect(executeMock.mock.calls[4][0]).toMatch(/UPDATE audit_logs/);
      expect(executeMock.mock.calls[4][0]).toMatch(/JSON_REMOVE\(/);
      expect(executeMock.mock.calls[4][0]).toMatch(/'\$\.email'/);
      expect(executeMock.mock.calls[4][0]).toMatch(
        /WHERE entidade = 'usuarios'\s+AND entidade_id = \?/,
      );
      expect(executeMock.mock.calls[4][1]).toEqual([9]);

      // Só os horários que ainda não começaram são liberados.
      expect(executeMock.mock.calls[5][0]).toMatch(/UPDATE reserva_blocos/);
      expect(executeMock.mock.calls[5][0]).toMatch(/r\.status IN \('PENDENTE', 'APROVADA'\)/);
      expect(executeMock.mock.calls[5][0]).toMatch(/TIMESTAMP\(rb\.data, rb\.hora_inicio\) > \?/);
      expect(executeMock.mock.calls[5][1]).toEqual([9, '2026-11-17 10:30:00']);

      // Reserva que ficou sem nenhum horário ativo vira CANCELADA.
      expect(executeMock.mock.calls[6][0]).toMatch(/SET r\.status = 'CANCELADA'/);
      expect(executeMock.mock.calls[6][0]).toMatch(/NOT EXISTS/);
      expect(executeMock.mock.calls[6][1]).toEqual([9]);
    });

    it('bloqueia anonimização com ULTIMA_COORDENACAO quando usuário é a única Coordenação ativa de uma unidade', async () => {
      executeMock
        .mockResolvedValueOnce([
          [{ id: 1, unidade_id: 1, perfil: 'COORDENACAO', ativo: 1, anonimizado_em: null }],
        ])
        .mockResolvedValueOnce([[{ unidade_id: 2 }]]) // coordUnits em usuario_unidades
        .mockResolvedValueOnce([[]]); // nenhuma outra COORDENACAO ativa na unidade 2

      await expect(lgpdModel.anonymizeUsuarioById(1, 'hash')).rejects.toMatchObject({
        code: 'ULTIMA_COORDENACAO',
      });
      expect(executeMock).toHaveBeenCalledTimes(3);
    });

    it('bloqueia anonimização de Coordenação legada (sem usuario_unidades) quando é a única ativa na unidade', async () => {
      executeMock
        .mockResolvedValueOnce([
          [{ id: 1, unidade_id: 1, perfil: 'COORDENACAO', ativo: 1, anonimizado_em: null }],
        ])
        .mockResolvedValueOnce([[]]) // coordUnits
        .mockResolvedValueOnce([[]]) // anyLinkRows (legado)
        .mockResolvedValueOnce([[{ id: 1 }]]) // unidade ativa
        .mockResolvedValueOnce([[]]); // nenhuma outra COORDENACAO ativa na unidade 1

      await expect(lgpdModel.anonymizeUsuarioById(1, 'hash')).rejects.toMatchObject({
        code: 'ULTIMA_COORDENACAO',
      });
      expect(executeMock).toHaveBeenCalledTimes(5);
    });

    it('permite anonimização quando todas as unidades onde é Coordenação possuem outra Coordenação ativa', async () => {
      executeMock
        .mockResolvedValueOnce([
          [{ id: 1, unidade_id: 1, perfil: 'COORDENACAO', ativo: 1, anonimizado_em: null }],
        ])
        .mockResolvedValueOnce([[{ unidade_id: 1 }, { unidade_id: 2 }]]) // coordUnits
        .mockResolvedValueOnce([[{ id: 10 }]]) // outra coordenação na unidade 1
        .mockResolvedValueOnce([[{ id: 11 }]]) // outra coordenação na unidade 2
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValue([{}]);

      const ok = await lgpdModel.anonymizeUsuarioById(1, 'hash');

      expect(ok).toBe(true);
      expect(executeMock).toHaveBeenCalledTimes(9);
    });

    it('retorna false quando o usuário não existe ou já foi anonimizado', async () => {
      executeMock.mockResolvedValueOnce([[]]);

      const ok = await lgpdModel.anonymizeUsuarioById(999, 'hash');

      expect(ok).toBe(false);
      expect(executeMock).toHaveBeenCalledTimes(1);
    });
  });
});
