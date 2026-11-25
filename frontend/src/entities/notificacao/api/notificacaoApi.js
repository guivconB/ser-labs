import { get, patch } from '@/shared/api';

export const NOTIFICACOES_ENDPOINT = '/api/notificacoes';

function extrairData(response) {
  return response?.data ?? response;
}

export async function getNotificacoes(limit = 30) {
  const query = limit ? `?limit=${encodeURIComponent(limit)}` : '';
  const response = await get(`${NOTIFICACOES_ENDPOINT}${query}`);
  const data = extrairData(response);
  return {
    notificacoes: Array.isArray(data?.notificacoes) ? data.notificacoes : [],
    nao_lidas: Number(data?.nao_lidas ?? 0),
  };
}

export async function marcarNotificacaoComoLida(id) {
  const response = await patch(`${NOTIFICACOES_ENDPOINT}/${encodeURIComponent(id)}`);
  return extrairData(response);
}

export async function marcarTodasNotificacoesComoLidas() {
  const response = await patch(`${NOTIFICACOES_ENDPOINT}/marcar-todas-lidas`);
  return extrairData(response);
}
