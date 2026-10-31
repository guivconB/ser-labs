import jwt from 'jsonwebtoken';

// Gera um token igual ao emitido no login (mesmo segredo e mesmo formato de payload).
export function tokenFor({ id = 1, perfil = 'COORDENACAO' } = {}, options = {}) {
  return jwt.sign({ id, perfil }, process.env.JWT_SECRET, { expiresIn: '1h', ...options });
}

// Valor pronto para o header Authorization.
export function bearer(claims) {
  return `Bearer ${tokenFor(claims)}`;
}
