import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/auditLogModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
}));

const auditLogModel = await import('../../../src/models/auditLogModel.js');
const { recordAuditLog, listAuditLogs } = await import('../../../src/services/auditLogService.js');

describe('auditLogService.recordAuditLog', () => {
  it('registra evento administrativo na trilha de auditoria', async () => {
    auditLogModel.create.mockResolvedValue({ id: 1 });

    const res = await recordAuditLog({
      unidadeId: 1,
      usuarioId: 2,
      acao: 'APPROVE_RESERVATION',
      entidade: 'reservas',
      entidadeId: 15,
      detalhes: { justificativa: 'Ok' },
    });

    expect(res).toEqual({ id: 1 });
    expect(auditLogModel.create).toHaveBeenCalledWith({
      unidade_id: 1,
      usuario_id: 2,
      acao: 'APPROVE_RESERVATION',
      entidade: 'reservas',
      entidade_id: 15,
      detalhes: { justificativa: 'Ok' },
    });
  });

  it('não propaga erro se a gravação de auditoria falhar', async () => {
    auditLogModel.create.mockRejectedValue(new Error('DB indisponível'));

    await expect(
      recordAuditLog({
        unidadeId: 1,
        usuarioId: 2,
        acao: 'CREATE_USER',
        entidade: 'usuarios',
        entidadeId: 5,
      }),
    ).resolves.toBeNull();
  });

  it('ignora quando acao ou entidade não são informadas', async () => {
    await expect(recordAuditLog({ acao: '', entidade: 'usuarios' })).resolves.toBeNull();
    expect(auditLogModel.create).not.toHaveBeenCalled();
  });

  it('lista logs de auditoria delegando para o model', async () => {
    auditLogModel.findAll.mockResolvedValue([{ id: 1 }]);
    const logs = await listAuditLogs({ unidadeId: 1, limit: 10 });
    expect(logs).toEqual([{ id: 1 }]);
    expect(auditLogModel.findAll).toHaveBeenCalledWith({ unidadeId: 1, limit: 10 });
  });
});
