function toBase64Url(value) {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

// Gera um JWT SEM assinatura válida, com o payload informado.
// Uso exclusivo do modo mock e dos testes: o backend nunca aceitaria este token.
export function createUnsignedJwt(payload) {
  return `${toBase64Url({ alg: 'none', typ: 'JWT' })}.${toBase64Url(payload)}.mock`;
}

// Lê o "payload" (a parte do meio) de um JWT sem validar a assinatura.
// A validação de verdade é feita pelo backend; aqui só lemos dados como perfil e expiração.
export function decodeJwtPayload(token) {
  if (typeof token !== 'string') return null;

  const [, payload] = token.split('.');
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}
