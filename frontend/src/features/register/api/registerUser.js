import { post } from '@/shared/api';

// ATENÇÃO: o backend ainda não tem cadastro público. Hoje só existe POST /api/users
// (restrito à Coordenação, sem senha e sem código da instituição). Alinhar este endpoint
// e o corpo da requisição com o time de backend.
export const REGISTER_ENDPOINT = '/api/auth/register';

export function registerUser({ nome, cargo, email, senha, codigoInstituicao }) {
  return post(REGISTER_ENDPOINT, {
    nome: nome.trim(),
    perfil: cargo,
    email: email.trim(),
    senha,
    codigo_instituicao: codigoInstituicao.trim(),
  });
}
