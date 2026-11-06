import * as reservaService from '../services/reservaServices.js';

function internalError(res, action, error) {
  console.error(`Não foi possível ${action}`, error);
  return res.status(500).json({ error: `Não foi possível ${action}` });
}

export async function createReservation(req, res) {
  try {
    const validation = await reservaService.validateReservation(req.body, Number(req.user.id));
    if (validation.error)
      return res.status(validation.status ?? 400).json({ error: validation.error });
    const id = await reservaService.createReservation(validation.data);
    return res
      .status(201)
      .json({ message: 'Solicitação enviada para análise', data: { id, status: 'PENDENTE' } });
  } catch (error) {
    if (error.code === 'HORARIO_INDISPONIVEL')
      return res.status(409).json({ error: error.message });
    if (error.code === 'LABORATORIO_INDISPONIVEL')
      return res.status(404).json({ error: error.message });
    if (error.code === 'LABORATORIO_CAPACIDADE_ALTERADA')
      return res.status(409).json({ error: error.message });
    return internalError(res, 'criar a solicitação', error);
  }
}

export async function listMine(req, res) {
  try {
    const periodo = req.query.periodo ?? 'proximas';
    if (!['proximas', 'historico'].includes(periodo)) {
      return res.status(400).json({ error: 'periodo deve ser proximas ou historico' });
    }
    const data = await reservaService.getTeacherReservations(Number(req.user.id), periodo);
    return res.status(200).json({ data });
  } catch (error) {
    return internalError(res, 'listar as solicitações', error);
  }
}

export async function listPending(req, res) {
  try {
    return res.status(200).json({ data: await reservaService.getPendingReservations() });
  } catch (error) {
    return internalError(res, 'listar as solicitações pendentes', error);
  }
}

export async function decide(req, res) {
  const id = Number(req.params.id);
  if (!reservaService.isValidId(id))
    return res.status(400).json({ error: 'ID da solicitação inválido' });
  const { decisao, justificativa } = req.body ?? {};
  if (!['APROVADA', 'REJEITADA'].includes(decisao)) {
    return res.status(400).json({ error: 'decisao deve ser APROVADA ou REJEITADA' });
  }
  if (typeof justificativa !== 'string' || !justificativa.trim()) {
    return res.status(400).json({ error: 'justificativa é obrigatória' });
  }
  if (justificativa.trim().length > 2000) {
    return res.status(400).json({ error: 'justificativa deve ter no máximo 2000 caracteres' });
  }
  try {
    const updated = await reservaService.decideReservation(
      id,
      Number(req.user.id),
      decisao,
      justificativa.trim(),
    );
    if (!updated)
      return res.status(404).json({ error: 'Solicitação não encontrada ou já analisada' });
    return res
      .status(200)
      .json({ message: `Solicitação ${decisao.toLowerCase()}`, data: { id, status: decisao } });
  } catch (error) {
    return internalError(res, 'analisar a solicitação', error);
  }
}

export async function liveStatus(_req, res) {
  try {
    return res.status(200).json({ data: await reservaService.getLiveStatus() });
  } catch (error) {
    return internalError(res, 'consultar o painel ao vivo', error);
  }
}

export async function occupancyReport(_req, res) {
  try {
    return res.status(200).json({ data: await reservaService.getOccupancyReport() });
  } catch (error) {
    return internalError(res, 'consultar o relatório de ocupação', error);
  }
}

export async function listOccurrences(_req, res) {
  try {
    return res.status(200).json({ data: await reservaService.getOccurrences() });
  } catch (error) {
    return internalError(res, 'consultar as ocorrências', error);
  }
}
