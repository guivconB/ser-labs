import { post } from '@/shared/api';

export const LOGIN_ENDPOINT = '/api/users/login';

// Resposta do backend: { message, token, user }
export function loginUser({ email, senha }) {
  return post(LOGIN_ENDPOINT, { email: email.trim(), senha });
}
