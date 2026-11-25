import { ApiError, get, patch, post } from '@/shared/api';
import { validarId } from '@/shared/lib';

// POST /api/trocas
// Com blocoOferecidoId: troca mútua (o meu bloco pelo dele, mesmo laboratório).
// Sem ele: cessão, com os dados da turma que vai usar o horário.
export async function solicitarTroca({
  blocoAlvoId,
  blocoOferecidoId = null,
  mensagem = '',
  curso,
  disciplina,
  qtdAlunos,
  papCodigo,
}) {
  const alvo = validarId(blocoAlvoId);
  if (alvo === null) throw new ApiError('Horário inválido para troca', 400);

  const payload = { bloco_alvo_id: alvo };
  if (mensagem?.trim()) payload.mensagem = mensagem.trim();

  if (blocoOferecidoId != null) {
    const oferecido = validarId(blocoOferecidoId);
    if (oferecido === null) throw new ApiError('Horário oferecido inválido', 400);
    payload.bloco_oferecido_id = oferecido;
  } else {
    payload.curso = curso?.trim() ?? '';
    payload.qtd_alunos = Number(qtdAlunos);
    if (disciplina?.trim()) payload.disciplina = disciplina.trim();
    if (papCodigo?.trim()) payload.pap_codigo = papCodigo.trim();
  }

  const res = await post('/api/trocas', payload);
  return res?.data ?? res;
}

// GET /api/trocas?tipo=recebidas|enviadas
export async function getTrocas(tipo = 'recebidas') {
  const res = await get(`/api/trocas?tipo=${tipo === 'enviadas' ? 'enviadas' : 'recebidas'}`);
  const dados = res?.data ?? res;
  return Array.isArray(dados) ? dados : [];
}

// PATCH /api/trocas/:id  (acao: ACEITAR | RECUSAR | CANCELAR)
export async function responderTroca(id, acao, resposta = '') {
  const trocaId = validarId(id);
  if (trocaId === null) throw new ApiError('Pedido de troca inválido', 400);
  const body = { acao };
  if (resposta?.trim()) body.resposta = resposta.trim();
  const res = await patch(`/api/trocas/${trocaId}`, body);
  return res?.data ?? res;
}
