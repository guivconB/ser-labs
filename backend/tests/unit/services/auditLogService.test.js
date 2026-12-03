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

  it('remove dados pessoais de detalhes antes de gravar na auditoria', async () => {
    auditLogModel.create.mockResolvedValue({ id: 2 });

    await recordAuditLog({
      unidadeId: 1,
      usuarioId: 1,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidadeId: 20,
      detalhes: {
        perfil: 'DOCENTE',
        email: 'ana@serlabs.edu.br',
        nome: 'Ana Lima',
        matricula: 'DOC-20',
        curso_vinculado: 'Enfermagem',
        setor: 'Saúde',
        turno: 'MANHA',
      },
    });

    expect(auditLogModel.create).toHaveBeenCalledWith({
      unidade_id: 1,
      usuario_id: 1,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidade_id: 20,
      detalhes: { perfil: 'DOCENTE' },
    });
  });

  it('grava detalhes como null quando só havia dados pessoais', async () => {
    auditLogModel.create.mockResolvedValue({ id: 3 });

    await recordAuditLog({
      unidadeId: 1,
      usuarioId: 1,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidadeId: 21,
      detalhes: { email: 'so-email@serlabs.edu.br' },
    });

    expect(auditLogModel.create).toHaveBeenCalledWith({
      unidade_id: 1,
      usuario_id: 1,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidade_id: 21,
      detalhes: null,
    });
  });

  it('lista logs de auditoria delegando para o model', async () => {
    auditLogModel.findAll.mockResolvedValue([{ id: 1 }]);
    const logs = await listAuditLogs({ unidadeId: 1, limit: 10 });
    expect(logs).toEqual([{ id: 1 }]);
    expect(auditLogModel.findAll).toHaveBeenCalledWith({ unidadeId: 1, limit: 10 });
  });
});
