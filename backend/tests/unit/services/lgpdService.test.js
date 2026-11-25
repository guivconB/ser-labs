import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';

jest.unstable_mockModule('../../../src/models/userModel.js', () => ({
  findById: jest.fn(),
  findActiveById: jest.fn(),
  findPasswordHashById: jest.fn(),
  countActiveByPerfil: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/lgpdModel.js', () => ({
  createConsentimento: jest.fn(),
  findConsentimentosByUsuario: jest.fn(),
  findResumoTratamentoByUsuario: jest.fn(),
  anonymizeUsuarioById: jest.fn(),
}));

const userModel = await import('../../../src/models/userModel.js');
const lgpdModel = await import('../../../src/models/lgpdModel.js');
const lgpdService = await import('../../../src/services/lgpdService.js');
const { SenhaInvalidaError } = await import('../../../src/services/userServices.js');

describe('lgpdService.anonimizarContaPropria', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lança SenhaInvalidaError quando a senha atual não confere', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);

    await expect(
      lgpdService.anonimizarContaPropria(1, { senha_atual: 'SenhaErrada' }),
    ).rejects.toThrow(SenhaInvalidaError);

    expect(userModel.findActiveById).not.toHaveBeenCalled();
    expect(lgpdModel.anonymizeUsuarioById).not.toHaveBeenCalled();
  });

  it('lança UltimaCoordenacaoError quando o model bloqueia por ULTIMA_COORDENACAO', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);
    const err = new Error(
      'Não é possível anonimizar a única conta de Coordenação ativa da unidade.',
    );
    err.code = 'ULTIMA_COORDENACAO';
    lgpdModel.anonymizeUsuarioById.mockRejectedValueOnce(err);

    await expect(
      lgpdService.anonimizarContaPropria(1, { senha_atual: 'SenhaCorreta1' }),
    ).rejects.toThrow(lgpdService.UltimaCoordenacaoError);

    expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(1, expect.any(String));
  });

  it('permite anonimização quando a transação no model retorna true', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);
    lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(true);

    const resultado = await lgpdService.anonimizarContaPropria(1, {
      senha_atual: 'SenhaCorreta1',
    });

    expect(resultado).toBe(true);
    expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(1, expect.any(String));
  });
});
