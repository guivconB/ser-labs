import { mockError, mockResponse } from '@/shared/api';
import { createUnsignedJwt } from '@/shared/lib/jwt.js';

// Contas de teste do modo mock, uma por perfil. Valem só no frontend com VITE_USE_MOCKS ligado.
// A da Coordenação é a mesma do seed do banco (backend/db/schema.sql).
export const MOCK_USERS = [
  {
    id: 1,
    nome: 'Coordenação Geral',
    email: 'coordenacao@serlabs.edu.br',
    senha: 'coordenacao123',
    perfil: 'COORDENACAO',
  },
  {
    id: 2,
    nome: 'Prof. Diego',
    email: 'docente@serlabs.edu.br',
    senha: 'docente123',
    perfil: 'DOCENTE',
  },
  {
    id: 3,
    nome: 'Carla Técnica',
    email: 'tecnico@serlabs.edu.br',
    senha: 'tecnico123',
    perfil: 'TECNICO',
  },
];

const EIGHT_HOURS_IN_SECONDS = 8 * 60 * 60;

// Token com o mesmo payload do backend (id, perfil, exp). A assinatura é falsa.
function createFakeToken({ id, perfil }) {
  const now = Math.floor(Date.now() / 1000);
  return createUnsignedJwt({ id, perfil, iat: now, exp: now + EIGHT_HOURS_IN_SECONDS });
}

export function mockLoginUser({ email, senha }) {
  const found = MOCK_USERS.find(
    (user) => user.email === email.trim().toLowerCase() && user.senha === senha,
  );

  if (!found) {
    return mockError('Email ou senha inválidos', 401);
  }

  const { id, nome, perfil } = found;
  return mockResponse({
    message: 'Login realizado com sucesso',
    token: createFakeToken(found),
    user: { id, nome, email: found.email, perfil },
  });
}
