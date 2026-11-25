import * as notificacaoModel from '../models/notificacaoModel.js';

function serviceError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

export async function listMinhasNotificacoes({ usuario_id, unidade_id = null, limit = 30 }) {
  const [notificacoes, nao_lidas] = await Promise.all([
    notificacaoModel.findByUsuario({ usuario_id, unidade_id, limit }),
    notificacaoModel.countUnread({ usuario_id, unidade_id }),
  ]);
  return { notificacoes, nao_lidas };
}

export async function marcarComoLida(id, { usuario_id, unidade_id = null }) {
  const parsedId = Number(id);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw serviceError('ID da notificação inválido', 400, 'INVALID_NOTIFICATION_ID');
  }

  const updated = await notificacaoModel.markAsRead(parsedId, { usuario_id, unidade_id });
  if (!updated) {
    throw serviceError('Notificação não encontrada', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return updated;
}

export async function marcarTodasComoLidas({ usuario_id, unidade_id = null }) {
  const atualizadas = await notificacaoModel.markAllAsRead({ usuario_id, unidade_id });
  return { atualizadas };
}

export async function notificarReservaSolicitada(connection, { reservation, area_id, unidade_id }) {
  try {
    const targetUnidadeId = unidade_id ?? reservation?.unidade_id ?? null;
    const destinatarios = await notificacaoModel.findDestinatariosReserva(connection, {
      unidade_id: targetUnidadeId,
      area_id,
    });
    if (!Array.isArray(destinatarios) || destinatarios.length === 0) return;

    const codigo = reservation?.codigo ? ` (${reservation.codigo})` : '';
    const items = destinatarios.map((dest) => ({
      usuario_id: dest.id,
      unidade_id: targetUnidadeId,
      tipo: 'RESERVA_SOLICITADA',
      titulo: 'Nova solicitação de reserva',
      mensagem: `Uma nova reserva${codigo} aguarda aprovação.`,
      link:
        dest.perfil === 'COORDENACAO'
          ? '/painel/coordenacao/aprovacoes'
          : '/painel/tecnico/aprovacoes',
    }));

    await notificacaoModel.insertMany(connection, items);
  } catch {
    // Melhor esforço: não interrompe o fluxo principal da reserva
  }
}

export async function notificarStatusReserva(
  connection,
  { reservationId, status, justificativa = null },
) {
  try {
    const resumo = await notificacaoModel.findReservaResumo(connection, reservationId);
    if (!resumo?.docente_id) return;

    const codigo = resumo.codigo ? ` (${resumo.codigo})` : '';
    const lab = resumo.laboratorio_nome ? ` em ${resumo.laboratorio_nome}` : '';

    let tipo = 'RESERVA_ATUALIZADA';
    let titulo = 'Atualização de reserva';
    let mensagem = `Sua reserva${codigo}${lab} foi atualizada.`;

    if (status === 'APROVADA') {
      tipo = 'RESERVA_APROVADA';
      titulo = 'Reserva aprovada';
      mensagem = `Sua reserva${codigo}${lab} foi aprovada.`;
    } else if (status === 'REJEITADA') {
      tipo = 'RESERVA_REJEITADA';
      titulo = 'Reserva rejeitada';
      mensagem = justificativa
        ? `Sua reserva${codigo}${lab} foi rejeitada: ${justificativa}`
        : `Sua reserva${codigo}${lab} foi rejeitada.`;
    } else if (status === 'CANCELADA') {
      tipo = 'RESERVA_CANCELADA';
      titulo = 'Reserva cancelada';
      mensagem = `A reserva${codigo}${lab} foi cancelada.`;
    }

    await notificacaoModel.insert(connection, {
      usuario_id: resumo.docente_id,
      unidade_id: resumo.unidade_id ?? null,
      tipo,
      titulo,
      mensagem: mensagem.slice(0, 500),
      link: '/painel/docente',
    });
  } catch {
    // Melhor esforço
  }
}

export async function notificarTrocaSolicitada(
  connection,
  { destinatario_id, unidade_id, tipo, data, hora_inicio },
) {
  try {
    if (!destinatario_id) return;
    const modo = tipo === 'MUTUA' ? 'troca mútua' : 'cessão de horário';
    const horario =
      data && hora_inicio ? ` para ${data} às ${String(hora_inicio).slice(0, 5)}` : '';
    await notificacaoModel.insert(connection, {
      usuario_id: destinatario_id,
      unidade_id: unidade_id ?? null,
      tipo: 'TROCA_SOLICITADA',
      titulo: 'Novo pedido de troca de horário',
      mensagem: `Você recebeu uma solicitação de ${modo}${horario}.`,
      link: '/painel/docente',
    });
  } catch {
    // Melhor esforço
  }
}

export async function notificarTrocaRespondida(
  connection,
  { solicitante_id, destinatario_id, unidade_id, status },
) {
  try {
    const targetUser = status === 'CANCELADA' ? destinatario_id : solicitante_id;
    if (!targetUser) return;

    const map = {
      ACEITA: {
        tipo: 'TROCA_ACEITA',
        titulo: 'Troca de horário aceita',
        mensagem: 'Seu pedido de troca de horário foi aceito.',
      },
      RECUSADA: {
        tipo: 'TROCA_RECUSADA',
        titulo: 'Troca de horário recusada',
        mensagem: 'Seu pedido de troca de horário foi recusado.',
      },
      CANCELADA: {
        tipo: 'TROCA_CANCELADA',
        titulo: 'Troca de horário cancelada',
        mensagem: 'Um pedido de troca de horário recebido foi cancelado pelo solicitante.',
      },
    };
    const info = map[status];
    if (!info) return;

    await notificacaoModel.insert(connection, {
      usuario_id: targetUser,
      unidade_id: unidade_id ?? null,
      ...info,
      link: '/painel/docente',
    });
  } catch {
    // Melhor esforço
  }
}
