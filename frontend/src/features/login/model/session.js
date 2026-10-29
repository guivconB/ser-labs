const TOKEN_KEY = 'serlabs.token';

// O armazenamento pode estar bloqueado (janela anônima, por exemplo); nesse caso a sessão
// vale só até recarregar a página.
export function saveToken(token) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // sem armazenamento disponível
  }
}
