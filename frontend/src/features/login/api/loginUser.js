import { post } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { mockLoginUser } from './loginUser.mock.js';

export const LOGIN_ENDPOINT = '/api/users/login';

// Resposta do backend: { message, token, user }
export function loginUser({ email, senha }) {
  if (env.useMocks) return mockLoginUser({ email, senha });
  return post(LOGIN_ENDPOINT, { email: email.trim(), senha });
}
