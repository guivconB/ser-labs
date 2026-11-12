import { detalhesDaReserva } from '../formatos.js';

export default function reservaRejeitada(reserva) {
  const detalhes = detalhesDaReserva(reserva);
  if (reserva.justificativa) detalhes.push(['Justificativa', reserva.justificativa]);

  return {
    assunto: 'Sua solicitação de reserva não foi aprovada',
    titulo: 'Solicitação de reserva não aprovada',
    paragrafos: [
      `Olá, ${reserva.docente_nome}!`,
      'Sua solicitação de reserva foi analisada e não pôde ser aprovada.',
    ],
    detalhes,
    notas: ['Você pode fazer uma nova solicitação em outro horário ou laboratório.'],
  };
}
