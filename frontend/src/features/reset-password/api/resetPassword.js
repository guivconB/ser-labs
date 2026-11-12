import { mockError, mockResponse, post } from '@/shared/api';
import { env } from '@/shared/config/env.js';

export const ESQUECI_SENHA_ENDPOINT = '/api/users/esqueci-senha';
export const REDEFINIR_SENHA_ENDPOINT = '/api/users/redefinir-senha';

// No modo mock, este token simula um link vencido para dar para ver a tela de erro.
export const MOCK_TOKEN_EXPIRADO = 'expirado';

// Pede o link de redefinição. O backend responde igual exista ou não a conta,
// então a tela nunca fica sabendo se o email está cadastrado.
export function requestPasswordReset(email) {
  if (env.useMocks) {
    return mockResponse({
      message: 'Se o email estiver cadastrado, enviaremos um link para redefinir a senha',
    });
  }

  return post(ESQUECI_SENHA_ENDPOINT, { email: email.trim() });
}

// Troca a senha usando o token que veio no link do email.
export function resetPassword({ token, senhaNova }) {
  if (env.useMocks) {
    return token === MOCK_TOKEN_EXPIRADO
      ? mockError('Link de redefinição inválido ou expirado', 400)
      : mockResponse({ message: 'Senha redefinida com sucesso' });
  }

  return post(REDEFINIR_SENHA_ENDPOINT, { token, senha_nova: senhaNova });
}
