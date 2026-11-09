import { decodeJwtPayload } from '@/shared/lib/jwt.js';
import { MOCK_USERS, mockLoginUser } from './loginUser.mock.js';

describe('login mock', () => {
  it.each(MOCK_USERS)('entra como $perfil', async ({ email, senha, perfil, id }) => {
    const { token, user } = await mockLoginUser({ email, senha });

    expect(user).toEqual(expect.objectContaining({ id, email, perfil }));
    expect(user).not.toHaveProperty('senha');
    expect(decodeJwtPayload(token)).toEqual(expect.objectContaining({ id, perfil }));
  });

  it('recusa senha errada com o mesmo erro do backend', async () => {
    await expect(
      mockLoginUser({ email: 'docente@serlabs.edu.br', senha: 'errada' }),
    ).rejects.toMatchObject({ message: 'Email ou senha inválidos', status: 401 });
  });
});
