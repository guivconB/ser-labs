import { detalhesDaReserva } from '../formatos.js';

export default function reservaAprovada(reserva) {
  const detalhes = detalhesDaReserva(reserva);
  if (reserva.justificativa) detalhes.push(['Observação do avaliador', reserva.justificativa]);

  return {
    assunto: 'Seu agendamento foi confirmado',
    titulo: 'Agendamento confirmado',
    paragrafos: [
      `Olá, ${reserva.docente_nome}!`,
      'Sua reserva foi aprovada e o laboratório está reservado para você nos horários abaixo.',
    ],
    detalhes,
    notas: ['Se não for mais usar o laboratório, cancele a reserva para liberar o horário.'],
  };
}
