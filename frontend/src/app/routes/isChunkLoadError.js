// Erros típicos de quando o arquivo (chunk) de uma página lazy não carrega: rede caiu ou
// houve deploy e o hash do arquivo mudou enquanto a aba estava aberta.
const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed/i;

export function isChunkLoadError(error) {
  if (!error) return false;
  return error.name === 'ChunkLoadError' || CHUNK_ERROR_PATTERN.test(String(error.message ?? ''));
}
