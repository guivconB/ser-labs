/**
 * Normaliza um objeto de usuário da API, garantindo tipos consistentes.
 * Converte `ativo` (0/1 ou boolean) para boolean estrito.
 */
export function normalizeUser(user) {
  if (!user) return user;
  return {
    ...user,
    ativo: Boolean(Number(user.ativo)),
  };
}
