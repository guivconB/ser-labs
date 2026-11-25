import { withTransaction } from '../config/db.js';
import { fromFormatInTimezone, nowInTimezone } from '../config/timezone.js';
import * as trocaModel from '../models/trocaModel.js';
import * as notificacaoService from './notificacaoService.js';

// Regras da troca de horário (decisão de 24/11/2026):
// - MUTUA: quem pede oferece um bloco aprovado dele no mesmo laboratório e os dois trocam data/hora.
// - CESSAO: quem pede só pede; se aceita, o bloco vai para uma reserva nova dele, já aprovada.
// - Vale quando o outro professor aceita, sem aval do Técnico.
// - Os dois horários precisam estar fora da antecedência mínima da área (72 h); depois, expira.

export const ACOES = ['ACEITAR', 'RECUSAR', 'CANCELAR'];
export const TIPOS_LISTA = ['recebidas', 'enviadas'];

function erro(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function isValidId(id) {
  return typeof id !== 'boolean' && Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

function parseInteiro(valor) {
  if (typeof valor === 'boolean' || valor == null || valor === '') return NaN;
  return Number(valor);
}

function textoOpcional(valor, campo, max) {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string' || valor.trim().length > max) {
    throw erro('INVALID_TROCA', `${campo} deve ser um texto de até ${max} caracteres`);
  }
  return valor.trim() || null;
}

function inicioDoBloco(bloco, timezone) {
  return fromFormatInTimezone(
    `${bloco.data} ${String(bloco.hora_inicio).slice(0, 8).padEnd(8, ':00')}`,
    'yyyy-MM-dd HH:mm:ss',
    timezone,
  );
}

// O horário ainda pode ser trocado? (fora da antecedência mínima da área)
export function dentroDoPrazo(bloco, agora, timezone = null) {
  const inicio = inicioDoBloco(bloco, timezone);
  const horas = Number(bloco.antecedencia_min_horas ?? 72);
  return inicio.isValid && inicio > agora.plus({ hours: horas });
}

function exigirBlocoTrocavel(bloco, { unidadeId, agora, timezone, quem }) {
  if (
    !bloco ||
    (unidadeId != null && bloco.unidade_id != null && Number(bloco.unidade_id) !== unidadeId)
  ) {
    throw erro('BLOCK_NOT_FOUND', `Horário ${quem} não encontrado`);
  }
  if (Number(bloco.ativo) !== 1 || bloco.reserva_status !== 'APROVADA') {
    throw erro('TROCA_INDISPONIVEL', `Só dá para trocar horários aprovados (horário ${quem})`);
  }
  if (Number(bloco.laboratorio_ativo) !== 1) {
    throw erro('TROCA_INDISPONIVEL', 'O laboratório está inativo');
  }
  if (!dentroDoPrazo(bloco, agora, timezone)) {
    throw erro(
      'TROCA_DEADLINE',
      `A troca só pode ser feita com mais de ${Number(bloco.antecedencia_min_horas ?? 72)} horas de antecedência`,
    );
  }
}

function validarDadosCessao(dados, alvo) {
  const curso = textoOpcional(dados.curso, 'curso', 120);
  const disciplina = textoOpcional(dados.disciplina, 'disciplina', 120);
  const papCodigo = textoOpcional(dados.pap_codigo, 'pap_codigo', 30);
  const qtdAlunos = parseInteiro(dados.qtd_alunos);

  if (!curso) throw erro('INVALID_TROCA', 'Informe o curso da turma que vai usar o horário');
  if (!Number.isSafeInteger(qtdAlunos) || qtdAlunos < 1 || qtdAlunos > 65_535) {
    throw erro('INVALID_TROCA', 'qtd_alunos deve ser um inteiro entre 1 e 65535');
  }
  const lotacao = alvo.lotacao_padrao == null ? null : Number(alvo.lotacao_padrao);
  if (lotacao !== null && qtdAlunos > lotacao) {
    throw erro(
      'INVALID_TROCA',
      `Um horário comporta no máximo ${lotacao} alunos neste laboratório`,
    );
  }
  if (alvo.area === 'SAUDE' && (!disciplina || !papCodigo)) {
    throw erro('INVALID_TROCA', 'Em laboratórios de Saúde, informe a disciplina e o código da PAP');
  }

  return { curso, disciplina, qtd_alunos: qtdAlunos, pap_codigo: papCodigo };
}

export async function solicitarTroca(
  { solicitanteId, unidadeId, timezone = null, now = null },
  body = {},
) {
  const blocoAlvoId = parseInteiro(body.bloco_alvo_id);
  const temOferta = body.bloco_oferecido_id != null && body.bloco_oferecido_id !== '';
  const blocoOferecidoId = temOferta ? parseInteiro(body.bloco_oferecido_id) : null;

  if (!isValidId(blocoAlvoId)) throw erro('INVALID_TROCA', 'bloco_alvo_id inválido');
  if (temOferta && !isValidId(blocoOferecidoId)) {
    throw erro('INVALID_TROCA', 'bloco_oferecido_id inválido');
  }
  const mensagem = textoOpcional(body.mensagem, 'mensagem', 500);
  const agora = nowInTimezone(timezone, now);

  return await withTransaction(async (connection) => {
    const idsParaLock =
      temOferta && blocoOferecidoId !== blocoAlvoId
        ? [blocoAlvoId, blocoOferecidoId].sort((a, b) => a - b)
        : [blocoAlvoId];
    const travados = new Map();
    for (const id of idsParaLock) {
      travados.set(id, await trocaModel.lockBloco(connection, id));
    }

    const alvo = travados.get(blocoAlvoId);
    exigirBlocoTrocavel(alvo, { unidadeId, agora, timezone, quem: 'pedido' });

    if (Number(alvo.docente_id) === solicitanteId) {
      throw erro('INVALID_TROCA', 'Este horário já é seu');
    }
    if (await trocaModel.existePendenteDoSolicitante(connection, solicitanteId, blocoAlvoId)) {
      throw erro('TROCA_DUPLICADA', 'Você já tem um pedido de troca pendente para este horário');
    }

    const dados = {
      unidade_id: alvo.unidade_id ?? unidadeId,
      solicitante_id: solicitanteId,
      destinatario_id: alvo.docente_id,
      laboratorio_id: alvo.laboratorio_id,
      reserva_alvo_id: alvo.reserva_id,
      bloco_alvo_id: alvo.id,
      alvo_data: alvo.data,
      alvo_hora_inicio: alvo.hora_inicio,
      alvo_hora_fim: alvo.hora_fim,
      mensagem,
    };

    if (temOferta) {
      const oferecido = travados.get(blocoOferecidoId);
      exigirBlocoTrocavel(oferecido, { unidadeId, agora, timezone, quem: 'oferecido' });
      if (Number(oferecido.docente_id) !== solicitanteId) {
        throw erro('TROCA_FORBIDDEN', 'Você só pode oferecer um horário seu');
      }
      if (Number(oferecido.laboratorio_id) !== Number(alvo.laboratorio_id)) {
        throw erro('INVALID_TROCA', 'O horário oferecido precisa ser no mesmo laboratório');
      }
      Object.assign(dados, {
        tipo: 'MUTUA',
        bloco_oferecido_id: oferecido.id,
        oferecido_data: oferecido.data,
        oferecido_hora_inicio: oferecido.hora_inicio,
        oferecido_hora_fim: oferecido.hora_fim,
      });
    } else {
      Object.assign(dados, { tipo: 'CESSAO', ...validarDadosCessao(body, alvo) });
    }

    const id = await trocaModel.insert(connection, dados);
    await notificacaoService.notificarTrocaSolicitada(connection, {
      destinatario_id: dados.destinatario_id,
      unidade_id: dados.unidade_id,
      tipo: dados.tipo,
      data: dados.alvo_data,
      hora_inicio: dados.alvo_hora_inicio,
    });
    return { id, tipo: dados.tipo, status: 'PENDENTE' };
  });
}

function mesmoHorario(bloco, data, horaInicio, horaFim) {
  return (
    bloco.data === data &&
    String(bloco.hora_inicio).slice(0, 5) === String(horaInicio).slice(0, 5) &&
    String(bloco.hora_fim).slice(0, 5) === String(horaFim).slice(0, 5)
  );
}

async function aplicarMutua(connection, troca, alvo, oferecido) {
  const novoAlvo = {
    data: oferecido.data,
    hora_inicio: oferecido.hora_inicio,
    hora_fim: oferecido.hora_fim,
  };
  const novoOferecido = { data: alvo.data, hora_inicio: alvo.hora_inicio, hora_fim: alvo.hora_fim };
  const ignorar = [alvo.id, oferecido.id];

  for (const horario of [novoAlvo, novoOferecido]) {
    if (
      await trocaModel.existeConflito(connection, {
        laboratorio_id: alvo.laboratorio_id,
        ...horario,
        buffer_min: alvo.buffer_min,
        ignorar,
      })
    ) {
      throw erro(
        'RESERVATION_TIME_CONFLICT',
        `A troca encostaria em outra reserva sem o intervalo de ${alvo.buffer_min} minutos`,
      );
    }
  }

  try {
    await trocaModel.moverHorario(connection, alvo.id, novoAlvo);
    await trocaModel.moverHorario(connection, oferecido.id, novoOferecido);
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062) {
      throw erro(
        'RESERVATION_TIME_CONFLICT',
        'Já existe um horário desta reserva nesta data e hora',
      );
    }
    throw err;
  }
  return null;
}

async function aplicarCessao(connection, troca, alvo, agora) {
  const reserva = await trocaModel.criarReservaDaCessao(
    connection,
    {
      unidade_id: troca.unidade_id,
      docente_id: troca.solicitante_id,
      laboratorio_id: alvo.laboratorio_id,
      area: alvo.area,
      curso: troca.curso,
      disciplina: troca.disciplina,
      qtd_alunos: troca.qtd_alunos,
      pap_codigo: troca.pap_codigo,
    },
    { blocoId: alvo.id, trocaId: troca.id, ano: agora.year },
  );
  await trocaModel.cancelarSeFicouSemBlocos(connection, alvo.reserva_id);
  return reserva.id;
}

export async function responderTroca(
  id,
  { usuarioId, unidadeId, timezone = null, now = null },
  { acao, resposta } = {},
) {
  if (!isValidId(id)) throw erro('INVALID_TROCA', 'ID da troca inválido');
  const acaoNormalizada = typeof acao === 'string' ? acao.trim().toUpperCase() : '';
  if (!ACOES.includes(acaoNormalizada)) {
    throw erro('INVALID_TROCA', 'acao deve ser ACEITAR, RECUSAR ou CANCELAR');
  }
  const textoResposta = textoOpcional(resposta, 'resposta', 500);
  const agora = nowInTimezone(timezone, now);
  const agoraSql = agora.toFormat('yyyy-MM-dd HH:mm:ss');
  await trocaModel.expirarVencidas(agoraSql, unidadeId);

  const resultado = await withTransaction(async (connection) => {
    const troca = await trocaModel.lockById(connection, id);
    if (
      !troca ||
      (unidadeId != null && Number(troca.unidade_id) !== unidadeId) ||
      (Number(troca.solicitante_id) !== usuarioId && Number(troca.destinatario_id) !== usuarioId)
    ) {
      throw erro('TROCA_NOT_FOUND', 'Pedido de troca não encontrado');
    }
    if (troca.status !== 'PENDENTE') {
      throw erro(
        'TROCA_NOT_PENDING',
        `O pedido de troca não pode ser alterado porque está ${troca.status}`,
      );
    }

    if (acaoNormalizada === 'CANCELAR') {
      if (Number(troca.solicitante_id) !== usuarioId) {
        throw erro('TROCA_FORBIDDEN', 'Só quem pediu a troca pode cancelar o pedido');
      }
      await trocaModel.responder(connection, id, 'CANCELADA', textoResposta, null, agoraSql);
      await notificacaoService.notificarTrocaRespondida(connection, {
        solicitante_id: troca.solicitante_id,
        destinatario_id: troca.destinatario_id,
        unidade_id: troca.unidade_id,
        status: 'CANCELADA',
      });
      return 'OK';
    }

    if (Number(troca.destinatario_id) !== usuarioId) {
      throw erro('TROCA_FORBIDDEN', 'Só o professor que recebeu o pedido pode responder');
    }
    if (acaoNormalizada === 'RECUSAR') {
      await trocaModel.responder(connection, id, 'RECUSADA', textoResposta, null, agoraSql);
      await notificacaoService.notificarTrocaRespondida(connection, {
        solicitante_id: troca.solicitante_id,
        destinatario_id: troca.destinatario_id,
        unidade_id: troca.unidade_id,
        status: 'RECUSADA',
      });
      return 'OK';
    }

    // ACEITAR: os blocos precisam continuar como estavam quando o pedido foi feito.
    let alvo;
    let oferecido = null;
    if (troca.tipo === 'MUTUA') {
      const idsParaLock =
        troca.bloco_oferecido_id !== troca.bloco_alvo_id
          ? [troca.bloco_alvo_id, troca.bloco_oferecido_id].sort((a, b) => a - b)
          : [troca.bloco_alvo_id];
      const travados = new Map();
      for (const blocoId of idsParaLock) {
        travados.set(blocoId, await trocaModel.lockBloco(connection, blocoId));
      }
      alvo = travados.get(troca.bloco_alvo_id);
      oferecido = travados.get(troca.bloco_oferecido_id);
    } else {
      alvo = await trocaModel.lockBloco(connection, troca.bloco_alvo_id);
    }

    const indisponivel =
      !alvo ||
      Number(alvo.ativo) !== 1 ||
      Number(alvo.laboratorio_ativo) !== 1 ||
      alvo.reserva_status !== 'APROVADA' ||
      Number(alvo.docente_id) !== Number(troca.destinatario_id) ||
      !mesmoHorario(alvo, troca.alvo_data, troca.alvo_hora_inicio, troca.alvo_hora_fim) ||
      (troca.tipo === 'MUTUA' &&
        (!oferecido ||
          Number(oferecido.ativo) !== 1 ||
          Number(oferecido.laboratorio_ativo) !== 1 ||
          oferecido.reserva_status !== 'APROVADA' ||
          Number(oferecido.docente_id) !== Number(troca.solicitante_id) ||
          !mesmoHorario(
            oferecido,
            troca.oferecido_data,
            troca.oferecido_hora_inicio,
            troca.oferecido_hora_fim,
          )));
    if (indisponivel) {
      // Encerra o pedido (fica gravado) e avisa depois do commit
      await trocaModel.responder(
        connection,
        id,
        'CANCELADA',
        'Um dos horários mudou ou foi cancelado',
        null,
        agoraSql,
      );
      return 'INDISPONIVEL';
    }
    for (const bloco of [alvo, oferecido].filter(Boolean)) {
      if (!dentroDoPrazo(bloco, agora, timezone)) {
        throw erro(
          'TROCA_DEADLINE',
          `A troca só pode ser feita com mais de ${Number(bloco.antecedencia_min_horas ?? 72)} horas de antecedência`,
        );
      }
    }

    const reservaCriadaId =
      troca.tipo === 'MUTUA'
        ? await aplicarMutua(connection, troca, alvo, oferecido)
        : await aplicarCessao(connection, troca, alvo, agora);

    await trocaModel.responder(connection, id, 'ACEITA', textoResposta, reservaCriadaId, agoraSql);
    await trocaModel.cancelarPendentesDosBlocos(
      connection,
      [alvo.id, oferecido?.id].filter(Boolean),
      id,
      agoraSql,
    );
    await notificacaoService.notificarTrocaRespondida(connection, {
      solicitante_id: troca.solicitante_id,
      destinatario_id: troca.destinatario_id,
      unidade_id: troca.unidade_id,
      status: 'ACEITA',
    });
    return 'OK';
  });

  if (resultado === 'INDISPONIVEL') {
    throw erro(
      'TROCA_INDISPONIVEL',
      'Um dos horários mudou ou foi cancelado; o pedido de troca foi encerrado',
    );
  }
  return await trocaModel.findById(id);
}

export async function listarTrocas({ usuarioId, unidadeId, tipo, timezone = null, now = null }) {
  if (!TIPOS_LISTA.includes(tipo)) {
    throw erro('INVALID_TROCA', 'tipo deve ser recebidas ou enviadas');
  }
  const agora = nowInTimezone(timezone, now);
  await trocaModel.expirarVencidas(agora.toFormat('yyyy-MM-dd HH:mm:ss'), unidadeId);
  return await trocaModel.listar({ usuarioId, tipo, unidadeId });
}
