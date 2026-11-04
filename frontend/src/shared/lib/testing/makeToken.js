import { createUnsignedJwt } from '../jwt.js';

// Só para testes: token com o payload informado e exp padrão daqui a 1 hora.
export function makeToken(payload = {}) {
  return createUnsignedJwt({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload });
}
