import { post } from '@/shared/api';
import { LOGIN_ENDPOINT, loginUser } from './loginUser.js';

jest.mock('@/shared/api', () => ({
  post: jest.fn(),
}));

describe('loginUser (API real)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('chama POST /api/users/login com email aparado e senha', async () => {
    const respostaMock = {
      token: 'jwt-token-123',
      user: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
    };
    post.mockResolvedValue(respostaMock);

    const resultado = await loginUser({ email: '  docente@serlabs.edu.br  ', senha: '123' });

    expect(post).toHaveBeenCalledWith(LOGIN_ENDPOINT, {
      email: 'docente@serlabs.edu.br',
      senha: '123',
    });
    expect(resultado).toEqual(respostaMock);
  });

  it('propaga erro de autenticação caso as credenciais estejam erradas', async () => {
    post.mockRejectedValue(new Error('Email ou senha inválidos'));

    await expect(loginUser({ email: 'docente@serlabs.edu.br', senha: 'errada' })).rejects.toThrow(
      'Email ou senha inválidos',
    );
  });
});
