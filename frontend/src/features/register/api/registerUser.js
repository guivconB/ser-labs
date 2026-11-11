import { mockResponse, post } from '@/shared/api';
import { env } from '@/shared/config/env.js';

// ATENÇÃO: o backend ainda não tem cadastro público (a tela /registrar mostra um aviso no lugar
// do formulário; veja AUTOCADASTRO_HABILITADO em pages/register). Hoje só existe POST /api/users
// (restrito à Coordenação, sem senha e sem código da instituição). O contrato combinado é
// POST /api/users/register; falta o time de backend implementá-lo.
export const REGISTER_ENDPOINT = '/api/users/register';

export function registerUser({ nome, cargo, email, senha, codigoInstituicao }) {
  // No modo mock o cadastro só finge que deu certo (a conta não passa a existir no login mock)
  if (env.useMocks) return mockResponse({ message: 'Conta criada com sucesso' });

  return post(REGISTER_ENDPOINT, {
    nome: nome.trim(),
    perfil: cargo,
    email: email.trim(),
    senha,
    codigo_instituicao: codigoInstituicao.trim(),
  });
}
