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
    it('anonimiza o usuário, remove tokens e libera as reservas futuras em transação', async () => {
      executeMock.mockResolvedValueOnce([{ affectedRows: 1 }]).mockResolvedValue([{}]);
      const agora = DateTime.fromISO('2026-11-17T10:30:00', { zone: 'America/Maceio' });

      const ok = await lgpdModel.anonymizeUsuarioById(9, 'hash_inutilizavel', agora);

      expect(ok).toBe(true);
      expect(executeMock).toHaveBeenCalledTimes(4);
      expect(executeMock.mock.calls[0][0]).toMatch(/UPDATE usuarios/);
      expect(executeMock.mock.calls[0][1]).toEqual(['hash_inutilizavel', 9]);
      expect(executeMock.mock.calls[1][0]).toMatch(/DELETE FROM tokens_redefinicao_senha/);
      expect(executeMock.mock.calls[1][1]).toEqual([9]);

      // Só os horários que ainda não começaram são liberados.
      expect(executeMock.mock.calls[2][0]).toMatch(/UPDATE reserva_blocos/);
      expect(executeMock.mock.calls[2][0]).toMatch(/r\.status IN \('PENDENTE', 'APROVADA'\)/);
      expect(executeMock.mock.calls[2][0]).toMatch(/TIMESTAMP\(rb\.data, rb\.hora_inicio\) > \?/);
      expect(executeMock.mock.calls[2][1]).toEqual([9, '2026-11-17 10:30:00']);

      // Reserva que ficou sem nenhum horário ativo vira CANCELADA.
      expect(executeMock.mock.calls[3][0]).toMatch(/SET r\.status = 'CANCELADA'/);
      expect(executeMock.mock.calls[3][0]).toMatch(/NOT EXISTS/);
      expect(executeMock.mock.calls[3][1]).toEqual([9]);
    });

    it('retorna false quando o usuário não existe ou já foi anonimizado', async () => {
      executeMock.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const ok = await lgpdModel.anonymizeUsuarioById(999, 'hash');

      expect(ok).toBe(false);
      expect(executeMock).toHaveBeenCalledTimes(1);
    });
  });
});
