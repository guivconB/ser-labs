import { withTransaction } from '../config/db.js';
import * as notificationOutboxModel from '../models/notificationOutboxModel.js';
import * as reservationModel from '../models/reservationModel.js';
import { enviarEmail } from './emailService.js';

// Entrega dos avisos de reserva. As rotas só gravam o evento na outbox, junto com a mudança
// da reserva; este serviço lê os eventos pendentes e envia o email correspondente.
// Se o envio falhar, o evento volta para a fila e é tentado de novo mais tarde, então um
// servidor de email fora do ar não faz o aviso se perder.

const MODELO_POR_EVENTO = {
  RESERVATION_REQUESTED: 'reserva-recebida',
  RESERVATION_APPROVED: 'reserva-aprovada',
  RESERVATION_REJECTED: 'reserva-rejeitada',
  RESERVATION_CANCELLED: 'reserva-cancelada',
};

const LOTE = 20;
const ATRASO_INICIAL_SEG = 60;
const ATRASO_MAXIMO_SEG = 3_600;

// 1 min, 2 min, 4 min... até 1 hora entre as tentativas.
export function atrasoDaTentativa(tentativas) {
  const expoente = Math.max(0, Math.min(Number(tentativas) || 1, 10) - 1);
  return Math.min(ATRASO_INICIAL_SEG * 2 ** expoente, ATRASO_MAXIMO_SEG);
}

// Lança se o envio falhar. Eventos que não geram email (tipo desconhecido, reserva sem
// docente, docente cancelando a própria reserva) terminam sem erro e saem da fila.
async function entregar(evento) {
  const tipo = MODELO_POR_EVENTO[evento.event_type];
  if (!tipo) return;

  const dados = await reservationModel.findNotificationDataById(evento.reservation_id);
  if (!dados?.docente_email) return;

  const autorEhODocente =
    evento.actor_id != null && Number(evento.actor_id) === Number(dados.docente_id);
  if (evento.event_type === 'RESERVATION_CANCELLED' && autorEhODocente) return;

  await enviarEmail({ para: dados.docente_email, tipo, dados });
}

// Processa um lote de eventos pendentes. Pode rodar em mais de um processo ao mesmo tempo:
// a reivindicação na outbox garante que cada evento vai para um só.
// `reservaId` restringe o lote aos eventos de uma reserva.
export async function processarNotificacoes({ limite = LOTE, reservaId } = {}) {
  const eventos = await withTransaction((connection) =>
    notificationOutboxModel.reserveAvailable(connection, {
      limit: limite,
      reservationId: reservaId,
    }),
  );
  const resultado = { enviados: 0, falhas: 0 };

  for (const evento of eventos) {
    try {
      await entregar(evento);
      await withTransaction((connection) =>
        notificationOutboxModel.markSent(connection, evento.id, evento.processing_started_at),
      );
      resultado.enviados += 1;
    } catch (error) {
      resultado.falhas += 1;
      console.error(
        `Falha ao enviar a notificação ${evento.id} (${evento.event_type}, tentativa ${evento.attempts}):`,
        error,
      );

      try {
        await withTransaction((connection) =>
          notificationOutboxModel.recordFailure(
            connection,
            evento.id,
            error,
            atrasoDaTentativa(evento.attempts),
            evento.processing_started_at,
          ),
        );
      } catch (registroError) {
        // Sem o registro, o evento fica como "em processamento" e a própria outbox o
        // libera de novo quando o prazo da reivindicação vencer.
        console.error(`Falha ao reagendar a notificação ${evento.id}:`, registroError);
      }
    }
  }

  return resultado;
}

// Liga o processamento periódico (chamado pelo server.js). NOTIFICACOES_INTERVALO_SEG=0 desliga.
// Devolve uma função que para o processamento.
export function iniciarNotificacoes() {
  const configurado = process.env.NOTIFICACOES_INTERVALO_SEG;
  const segundos = configurado === undefined || configurado === '' ? 15 : Number(configurado);

  if (!Number.isFinite(segundos) || segundos <= 0) return () => {};

  let emAndamento = false;
  const timer = setInterval(async () => {
    // Um ciclo demorado (email lento) não pode empilhar com o próximo.
    if (emAndamento) return;
    emAndamento = true;

    try {
      await processarNotificacoes();
    } catch (error) {
      console.error('Falha ao processar as notificações pendentes:', error);
    } finally {
      emAndamento = false;
    }
  }, segundos * 1_000);

  // Não segura o processo aberto só por causa do timer.
  timer.unref();
  return () => clearInterval(timer);
}
