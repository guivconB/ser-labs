import { clearSession, getToken, getUser, saveSession } from './session.js';

const user = { id: 1, nome: 'Ana', email: 'ana@escola.edu', perfil: 'DOCENTE' };

describe('session', () => {
  beforeEach(() => window.localStorage.clear());

  it('guarda e devolve o token e o usuário', () => {
    saveSession({ token: 'abc', user });
    expect(getToken()).toBe('abc');
    expect(getUser()).toEqual(user);
  });

  it('devolve vazio quando não há sessão', () => {
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
  });

  it('limpa a sessão', () => {
    saveSession({ token: 'abc', user });
    clearSession();
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
  });
});
