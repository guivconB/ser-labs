import { post } from '@/shared/api';

export const ESQUECI_SENHA_ENDPOINT = '/api/users/esqueci-senha';
export const REDEFINIR_SENHA_ENDPOINT = '/api/users/redefinir-senha';

// Pede o link de redefinição. O backend responde igual exista ou não a conta,
// então a tela nunca fica sabendo se o email está cadastrado.
export function requestPasswordReset(email) {
  return post(ESQUECI_SENHA_ENDPOINT, { email: email.trim() });
}

// Troca a senha usando o token que veio no link do email.
export function resetPassword({ token, senhaNova }) {
  return post(REDEFINIR_SENHA_ENDPOINT, { token, senha_nova: senhaNova });
}
