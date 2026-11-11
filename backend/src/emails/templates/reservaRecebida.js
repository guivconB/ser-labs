import { detalhesDaReserva } from '../formatos.js';

export default function reservaRecebida(reserva) {
  return {
    assunto: 'Recebemos sua solicitação de reserva',
    titulo: 'Solicitação de reserva recebida',
    paragrafos: [
      `Olá, ${reserva.docente_nome}!`,
      'Sua solicitação de reserva foi registrada e está aguardando a análise da equipe do laboratório.',
    ],
    detalhes: detalhesDaReserva(reserva),
    notas: [
      'O horário só fica garantido depois da aprovação. Você recebe outro email assim que houver uma decisão.',
    ],
  };
}
