import * as reservationService from '../services/reservationServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

// Erros inesperados não são tratados aqui: o Express 5 encaminha as promises rejeitadas para o
// handler central (middlewares/errorHandler.js), que responde 500 genérico e registra o log.

// Erros de regra de negócio que viram respostas 4xx. São lançados pelo service/model de
// reservas com error.code, e a mensagem deles pode ir para o cliente.
const STATUS_POR_CODIGO = {
  INVALID_RESERVATION: 400,
  RESERVATION_FORBIDDEN: 403,
  LABORATORY_NOT_FOUND: 404,
  TURMA_NOT_FOUND: 404,
  LABORATORY_INACTIVE: 409,
  TURMA_INACTIVE: 409,
  RESERVATION_NOT_PENDING: 409,
  RESERVATION_TIME_CONFLICT: 409,
  DOCENTE_TIME_CONFLICT: 409,
  RESERVATION_NOT_CANCELLABLE: 409,
  RESERVATION_CANCEL_DEADLINE: 409,
};

// Constraints do MySQL que só fazem sentido na criação: as mensagens falam dos dados enviados
// no cadastro. Nas outras rotas, um erro desses é inesperado e segue para o handler central.
const ERRO_DE_CONSTRAINT_NA_CRIACAO = {
  ER_DUP_ENTRY: [409, 'Já existe uma reserva deste laboratório ou horário.'],
  ER_NO_REFERENCED_ROW_2: [
    400,
    'docente_id, laboratorio_id ou turma_id não corresponde a um registro cadastrado',
  ],
};

function respondWithReservationError(res, error) {
  if (!Object.hasOwn(STATUS_POR_CODIGO, error.code ?? '')) return null;

  return res.status(STATUS_POR_CODIGO[error.code]).json({ error: error.message });
}

function respondWithCreationConstraintError(res, error) {
  if (!Object.hasOwn(ERRO_DE_CONSTRAINT_NA_CRIACAO, error.code ?? '')) return null;

  const [status, mensagem] = ERRO_DE_CONSTRAINT_NA_CRIACAO[error.code];
  return res.status(status).json({ error: mensagem });
}

function isValidReservationId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getJustification(req, res) {
  const { justificativa } = req.body ?? {};

  if (
    justificativa != null &&
    (typeof justificativa !== 'string' || justificativa.trim().length > 2_000)
  ) {
    res.status(400).json({ error: 'justificativa deve ser um texto de até 2000 caracteres' });
    return undefined;
  }

  return justificativa?.trim() || null;
}

function getRejectionJustification(req, res) {
  const { justificativa } = req.body ?? {};

  if (justificativa === undefined || justificativa === null) {
    res.status(400).json({ error: 'justificativa é obrigatória para rejeitar uma reserva' });
    return undefined;
  }

  if (typeof justificativa !== 'string') {
    res.status(400).json({ error: 'justificativa deve ser um texto de até 2000 caracteres' });
    return undefined;
  }

  const trimmed = justificativa.trim();

  if (trimmed.length === 0) {
    res.status(400).json({ error: 'justificativa é obrigatória para rejeitar uma reserva' });
    return undefined;
  }

  if (trimmed.length > 2_000) {
    res.status(400).json({ error: 'justificativa deve ser um texto de até 2000 caracteres' });
    return undefined;
  }

  return trimmed;
}

export async function createReservation(req, res, next) {
  try {
    const body = req.body ?? {};
    const { laboratorio_id, turma_id, turma, curso, disciplina, qtd_alunos, observacao } = body;
    let turmaId;
    if (turma_id !== undefined && turma_id !== null && String(turma_id).trim() !== '') {
      turmaId = Number(turma_id);
      if (!isValidReservationId(turmaId)) {
        return res.status(400).json({ error: 'turma_id inválido' });
      }
    }
    let pap;
    try {
      pap = body.pap
        ? typeof body.pap === 'string'
          ? JSON.parse(body.pap)
          : body.pap
        : req.file || body.pap_codigo
          ? { codigo: body.pap_codigo }
          : undefined;
    } catch {
      return res.status(400).json({ error: 'pap deve ser um JSON válido' });
    }
    if (req.file) {
      pap = {
        ...(pap ?? {}),
        nome_arquivo: req.file.originalname,
        mime_type: req.file.mimetype,
        tamanho_bytes: req.file.size,
        conteudo: req.file.buffer,
      };
    }
    let horarios;
    try {
      horarios = typeof body.horarios === 'string' ? JSON.parse(body.horarios) : body.horarios;
    } catch {
      return res.status(400).json({ error: 'horarios deve ser um JSON válido' });
    }
    const docenteId = Number(req.user.id);
    const laboratorioId = Number(laboratorio_id);
    const quantidadeAlunos =
      typeof qtd_alunos === 'number' || (typeof qtd_alunos === 'string' && qtd_alunos.trim() !== '')
        ? Number(qtd_alunos)
        : NaN;

    if (!isValidReservationId(docenteId)) {
      return res.status(400).json({ error: 'docente_id inválido ou não informado' });
    }

    if (!isValidReservationId(laboratorioId)) {
      return res.status(400).json({ error: 'laboratorio_id inválido ou não informado' });
    }

    const unidadeId = getScopedUnidadeId(req);
    const payload = {
      docente_id: docenteId,
      laboratorio_id: laboratorioId,
      turma,
      curso,
      disciplina,
      qtd_alunos: quantidadeAlunos,
      observacao,
      pap,
      horarios,
    };
    if (turmaId !== undefined) payload.turma_id = turmaId;
    if (unidadeId !== undefined) payload.unidade_id = unidadeId;
    if (req.user?.timezone) payload.timezone = req.user.timezone;

    const reservation = await reservationService.createReservation(payload);

    await recordAuditLog({
      req,
      unidadeId: unidadeId ?? req.user?.unidade_id ?? null,
      usuarioId: docenteId,
      acao: 'CREATE_RESERVATION',
      entidade: 'reservas',
      entidadeId: reservation.id,
      detalhes: {
        codigo: reservation.codigo,
        laboratorio_id: laboratorioId,
        qtd_blocos: horarios.length,
      },
    });

    return res.status(201).json({
      message: 'Reserva criada com sucesso',
      data: reservation,
    });
  } catch (error) {
    return (
      respondWithReservationError(res, error) ??
      respondWithCreationConstraintError(res, error) ??
      next(error)
    );
  }
}

export async function listReservations(req, res) {
  if (req.user.perfil === 'TECNICO' && req.user.area_id == null) {
    return res.status(403).json({ error: 'Técnico sem área atribuída' });
  }
  const { status, area, laboratorio_id, data } = req.query;
  if (status && !['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'].includes(status)) {
    return res.status(400).json({ error: 'status inválido' });
  }
  if (area && !['SAUDE', 'TI'].includes(area)) {
    return res.status(400).json({ error: 'area inválida' });
  }
  if (laboratorio_id && !isValidReservationId(Number(laboratorio_id))) {
    return res.status(400).json({ error: 'laboratorio_id inválido' });
  }
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return res.status(400).json({ error: 'data deve estar no formato AAAA-MM-DD' });
  }
  const unidadeId = getScopedUnidadeId(req);
  const filters = {
    status,
    area,
    laboratorio_id: laboratorio_id ? Number(laboratorio_id) : undefined,
    data,
    area_id: req.user.perfil === 'TECNICO' ? req.user.area_id : undefined,
    ...(unidadeId !== undefined ? { unidade_id: unidadeId } : {}),
  };
  const reservations = await reservationService.getReservations(filters);

  return res.status(200).json({
    message: 'Lista de reservas retornada com sucesso',
    data: reservations,
  });
}

export async function listMine(req, res, next) {
  try {
    const unidadeId = getScopedUnidadeId(req);
    const hasOptions = unidadeId !== undefined || Boolean(req.user?.timezone);
    const reservations = hasOptions
      ? await reservationService.getMine(Number(req.user.id), req.query?.periodo, null, {
          unidade_id: unidadeId,
          timezone: req.user?.timezone,
        })
      : await reservationService.getMine(Number(req.user.id), req.query?.periodo);
    return res.status(200).json({
      message: 'Minhas reservas retornadas com sucesso',
      data: reservations,
    });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}

export async function downloadPap(req, res) {
  const reservationId = Number(req.params.id);
  if (!isValidReservationId(reservationId)) {
    return res.status(400).json({ error: 'ID da reserva inválido' });
  }
  if (req.user.perfil === 'TECNICO' && req.user.area_id == null) {
    return res.status(403).json({ error: 'Técnico sem área atribuída' });
  }
  const unidadeId = getScopedUnidadeId(req);
  const pap =
    unidadeId !== undefined
      ? await reservationService.getPapFile(reservationId, unidadeId)
      : await reservationService.getPapFile(reservationId);
  if (!pap) return res.status(404).json({ error: 'PAP não encontrado' });
  if (req.user.perfil === 'DOCENTE' && Number(pap.docente_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Você não pode visualizar esta PAP' });
  }
  if (
    req.user.perfil === 'TECNICO' &&
    req.user.area_id != null &&
    Number(pap.area_id) !== Number(req.user.area_id)
  ) {
    return res.status(403).json({ error: 'Você só pode visualizar PAPs da sua área' });
  }
  res.type(pap.mime_type);
  if (pap.nome_arquivo) res.attachment(pap.nome_arquivo);
  return res.send(pap.conteudo);
}

function respondWithReservationReadResult(req, res, reservation) {
  if (
    !reservation ||
    (reservation.unidade_id != null &&
      req.unidadeId != null &&
      Number(reservation.unidade_id) !== Number(req.unidadeId))
  ) {
    return res.status(404).json({ error: 'Reserva não encontrada' });
  }

  const isStaff = ['TECNICO', 'COORDENACAO'].includes(req.user.perfil);
  if (
    req.user.perfil === 'TECNICO' &&
    req.user.area_id != null &&
    Number(reservation.area_id) !== Number(req.user.area_id)
  ) {
    return res.status(403).json({ error: 'Você só pode visualizar reservas da sua área' });
  }
  if (!isStaff && Number(reservation.docente_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Você não pode visualizar esta reserva' });
  }

  return res.status(200).json({
    message: 'Reserva encontrada com sucesso',
    data: reservation,
  });
}

export async function getReservationByCodigo(req, res) {
  const codigo = typeof req.params.codigo === 'string' ? req.params.codigo.trim() : '';

  if (!codigo || codigo.length > 32) {
    return res.status(400).json({ error: 'Código da reserva inválido' });
  }
  if (req.user.perfil === 'TECNICO' && req.user.area_id == null) {
    return res.status(403).json({ error: 'Técnico sem área atribuída' });
  }

  const unidadeId = getScopedUnidadeId(req);
  const reservation =
    unidadeId !== undefined
      ? await reservationService.getReservationByCodigo(codigo, unidadeId)
      : await reservationService.getReservationByCodigo(codigo);

  return respondWithReservationReadResult(req, res, reservation);
}

export async function getReservation(req, res) {
  const reservationId = Number(req.params.id);

  if (!isValidReservationId(reservationId)) {
    return res.status(400).json({ error: 'ID da reserva inválido' });
  }
  if (req.user.perfil === 'TECNICO' && req.user.area_id == null) {
    return res.status(403).json({ error: 'Técnico sem área atribuída' });
  }

  const unidadeId = getScopedUnidadeId(req);
  const reservation =
    unidadeId !== undefined
      ? await reservationService.getReservationById(reservationId, unidadeId)
      : await reservationService.getReservationById(reservationId);

  return respondWithReservationReadResult(req, res, reservation);
}

export async function approveReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);
    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const justification = getJustification(req, res);
    if (justification === undefined) return res;

    const unidadeId = getScopedUnidadeId(req);
    const approved =
      unidadeId !== undefined
        ? await reservationService.approveReservation(
            reservationId,
            req.user,
            justification,
            unidadeId,
          )
        : await reservationService.approveReservation(reservationId, req.user, justification);
    if (!approved) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    await recordAuditLog({
      req,
      unidadeId: unidadeId ?? req.user?.unidade_id ?? null,
      acao: 'APPROVE_RESERVATION',
      entidade: 'reservas',
      entidadeId: reservationId,
      detalhes: justification ? { justificativa: justification } : null,
    });

    return res.status(200).json({ message: 'Reserva aprovada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}

export async function rejectReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);
    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const justification = getRejectionJustification(req, res);
    if (justification === undefined) return res;

    const unidadeId = getScopedUnidadeId(req);
    const rejected =
      unidadeId !== undefined
        ? await reservationService.rejectReservation(
            reservationId,
            req.user,
            justification,
            unidadeId,
          )
        : await reservationService.rejectReservation(reservationId, req.user, justification);
    if (!rejected) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    await recordAuditLog({
      req,
      unidadeId: unidadeId ?? req.user?.unidade_id ?? null,
      acao: 'REJECT_RESERVATION',
      entidade: 'reservas',
      entidadeId: reservationId,
      detalhes: { justificativa: justification },
    });

    return res.status(200).json({ message: 'Reserva rejeitada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}

export async function cancelReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);

    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const unidadeId = getScopedUnidadeId(req);
    const cancelled =
      unidadeId !== undefined
        ? await reservationService.cancelReservation(reservationId, req.user, null, unidadeId)
        : await reservationService.cancelReservation(reservationId, req.user);

    if (!cancelled) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    await recordAuditLog({
      req,
      unidadeId: unidadeId ?? req.user?.unidade_id ?? null,
      acao: 'CANCEL_RESERVATION',
      entidade: 'reservas',
      entidadeId: reservationId,
      detalhes: { perfil_autor: req.user?.perfil ?? null },
    });

    return res.status(200).json({ message: 'Reserva cancelada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}
