import { decodeJwtPayload } from './jwt.js';
import { makeToken } from './testing/makeToken.js';

describe('decodeJwtPayload', () => {
  it('lê o payload de um token', () => {
    const token = makeToken({ id: 7, perfil: 'DOCENTE', exp: 1900000000 });
    expect(decodeJwtPayload(token)).toEqual({ id: 7, perfil: 'DOCENTE', exp: 1900000000 });
  });

  it('retorna null para valores que não são JWT', () => {
    expect(decodeJwtPayload(undefined)).toBeNull();
    expect(decodeJwtPayload('')).toBeNull();
    expect(decodeJwtPayload('sem-pontos')).toBeNull();
    expect(decodeJwtPayload('a.@@@.c')).toBeNull();
  });
});
