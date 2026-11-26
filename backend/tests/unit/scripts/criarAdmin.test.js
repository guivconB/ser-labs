import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/userModel.js', () => ({
  create: jest.fn(),
  findInstitutionDomainByUnidadeId: jest.fn(),
}));

const userModel = await import('../../../src/models/userModel.js');
const { createAdminAccount, validateAdminPassword } =
  await import('../../../src/scripts/criarAdmin.js');

describe('Script criarAdmin (#25)', () => {
  it('valida tamanho e confirmação da senha temporária', () => {
    expect(validateAdminPassword('', '')).toMatch(/obrigatória/i);
    expect(validateAdminPassword('1234567', '1234567')).toMatch(/entre 8 e 72/i);
    expect(validateAdminPassword('SenhaValida1', 'OutraSenha1')).toMatch(/não confere/i);
    expect(validateAdminPassword('SenhaValida1', 'SenhaValida1')).toBeNull();
  });

  it('cria conta ADMIN com senha hash e email normalizado', async () => {
    userModel.findInstitutionDomainByUnidadeId.mockResolvedValue('serlabs.edu.br');
    userModel.create.mockResolvedValue({
      id: 42,
      nome: 'Admin Sistema',
      email: 'admin@serlabs.edu.br',
      perfil: 'ADMIN',
    });

    const created = await createAdminAccount({
      nome: '  Admin Sistema  ',
      email: '  ADMIN@SERLABS.EDU.BR ',
      senha: 'SenhaForte123!',
      confirmacao: 'SenhaForte123!',
    });

    expect(created.id).toBe(42);
    expect(userModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        nome: 'Admin Sistema',
        email: 'admin@serlabs.edu.br',
        perfil: 'ADMIN',
      }),
    );
    const payload = userModel.create.mock.calls[0][0];
    expect(payload.senha_hash).not.toBe('SenhaForte123!');
    expect(payload.senha_hash.startsWith('$2')).toBe(true);
  });
});
