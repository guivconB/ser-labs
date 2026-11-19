import { del, get, post } from '@/shared/api';

export const LGPD_ENDPOINT = '/api/lgpd';
export const TERMOS_VERSAO_ATUAL = '1.0';

export async function registrarConsentimentoLgpd({
  tipos = ['TERMOS_USO', 'POLITICA_PRIVACIDADE'],
  versao = TERMOS_VERSAO_ATUAL,
} = {}) {
  return post(`${LGPD_ENDPOINT}/consentimentos`, {
    tipos,
    versao,
    aceito: true,
  });
}

export async function getMeusDadosLgpd() {
  const response = await get(`${LGPD_ENDPOINT}/meus-dados`);
  return response?.data ?? response;
}

export async function excluirMinhaContaLgpd({ senha_atual }) {
  return del(`${LGPD_ENDPOINT}/meus-dados`, {
    senha_atual,
    confirmacao: true,
  });
}
