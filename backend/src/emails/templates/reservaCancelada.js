import { detalhesDaReserva } from '../formatos.js';

export default function reservaCancelada(reserva) {
  return {
    assunto: 'Sua reserva foi cancelada',
    titulo: 'Reserva cancelada',
    paragrafos: [
      `Olá, ${reserva.docente_nome}!`,
      'Sua reserva foi cancelada pela equipe do laboratório e os horários abaixo foram liberados.',
    ],
    detalhes: detalhesDaReserva(reserva),
    notas: ['Em caso de dúvida, procure a equipe técnica ou a Coordenação do laboratório.'],
  };
}
