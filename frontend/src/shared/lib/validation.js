/**
 * Valida se um identificador é um inteiro positivo seguro (número ou string numérica).
 * Retorna o número inteiro ou null se for inválido.
 */
export function validarId(id) {
  if (typeof id === 'number') {
    if (Number.isSafeInteger(id) && id > 0) {
      return id;
    }
    return null;
  }
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isSafeInteger(num) && num > 0) {
        return num;
      }
    }
    return null;
  }
  return null;
}
