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

  it('bloqueia anonimização quando for a única conta COORDENACAO ativa', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);
    userModel.findActiveById.mockResolvedValueOnce({
      id: 1,
      perfil: 'COORDENACAO',
      ativo: 1,
    });
    userModel.countActiveByPerfil.mockResolvedValueOnce(1);

    await expect(
      lgpdService.anonimizarContaPropria(1, { senha_atual: 'SenhaCorreta1' }),
    ).rejects.toThrow(lgpdService.UltimaCoordenacaoError);

    expect(userModel.countActiveByPerfil).toHaveBeenCalledWith('COORDENACAO');
    expect(lgpdModel.anonymizeUsuarioById).not.toHaveBeenCalled();
  });

  it('permite anonimização de COORDENACAO quando existe outra conta COORDENACAO ativa', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);
    userModel.findActiveById.mockResolvedValueOnce({
      id: 1,
      perfil: 'COORDENACAO',
      ativo: 1,
    });
    userModel.countActiveByPerfil.mockResolvedValueOnce(2);
    lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(true);

    const resultado = await lgpdService.anonimizarContaPropria(1, {
      senha_atual: 'SenhaCorreta1',
    });

    expect(resultado).toBe(true);
    expect(userModel.countActiveByPerfil).toHaveBeenCalledWith('COORDENACAO');
    expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(1, expect.any(String));
  });

  it('permite anonimização de DOCENTE sem consultar contagem de coordenação', async () => {
    const hash = await bcrypt.hash('SenhaCorreta1', 4);
    userModel.findPasswordHashById.mockResolvedValueOnce(hash);
    userModel.findActiveById.mockResolvedValueOnce({
      id: 3,
      perfil: 'DOCENTE',
      ativo: 1,
    });
    lgpdModel.anonymizeUsuarioById.mockResolvedValueOnce(true);

    const resultado = await lgpdService.anonimizarContaPropria(3, {
      senha_atual: 'SenhaCorreta1',
    });

    expect(resultado).toBe(true);
    expect(userModel.countActiveByPerfil).not.toHaveBeenCalled();
    expect(lgpdModel.anonymizeUsuarioById).toHaveBeenCalledWith(3, expect.any(String));
  });
});
