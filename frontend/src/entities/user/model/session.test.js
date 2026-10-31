import { getToken, getUser, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import {
  clearStoredSession,
  createSession,
  isSessionExpired,
  readStoredSession,
  storeSession,
} from './session.js';

const user = { id: 2, nome: 'Prof. Diego', email: 'docente@serlabs.edu.br', perfil: 'DOCENTE' };

describe('sessão', () => {
  beforeEach(() => window.localStorage.clear());

  it('cria a sessão com perfil e expiração vindos do token', () => {
    const token = makeToken({ id: 2, perfil: 'DOCENTE', exp: 1900000000 });
    expect(createSession(token, user)).toEqual({
      token,
      expiresAt: 1900000000 * 1000,
      user,
    });
  });

  it('não cria sessão sem expiração ou sem perfil', () => {
    expect(createSession('invalido', user)).toBeNull();
    expect(createSession(makeToken({ exp: undefined }), user)).toBeNull();
    expect(createSession(makeToken({ id: 1 }), { nome: 'Sem perfil' })).toBeNull();
  });

  it('sabe quando a sessão expirou', () => {
    expect(isSessionExpired({ expiresAt: 1000 }, 999)).toBe(false);
    expect(isSessionExpired({ expiresAt: 1000 }, 1000)).toBe(true);
    expect(isSessionExpired(null)).toBe(true);
  });

  it('guarda e recupera a sessão do navegador', () => {
    const session = createSession(makeToken({ id: 2, perfil: 'DOCENTE' }), user);
    storeSession(session);
    expect(readStoredSession()).toEqual(session);

    clearStoredSession();
    expect(readStoredSession()).toBeNull();
  });

  it('descarta a sessão guardada quando o token já expirou', () => {
    const expired = makeToken({
      id: 2,
      perfil: 'DOCENTE',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    saveSession({ token: expired, user });

    expect(readStoredSession()).toBeNull();
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
  });

  it('grava no mesmo lugar que o cliente HTTP lê o token', () => {
    const token = makeToken({ id: 2, perfil: 'DOCENTE' });
    storeSession(createSession(token, user));
    expect(getToken()).toBe(token);
    expect(getUser()).toEqual(user);
  });
});
