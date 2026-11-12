import { DateTime } from 'luxon';

// '2026-11-20' -> 'sexta-feira, 20/11/2026'
export function formatarData(data) {
  const valor = DateTime.fromISO(String(data), { locale: 'pt-BR' });
  return valor.isValid ? valor.toFormat('cccc, dd/MM/yyyy') : String(data);
}

// Uma linha por bloco da reserva, já na ordem em que o model devolve (data e horário).
export function formatarHorarios(blocos = []) {
  const variosGrupos = blocos.some((bloco) => Number(bloco.grupo) > 1);

  return blocos.map((bloco) => {
    const horario = `${formatarData(bloco.data)}, ${bloco.hora_inicio} às ${bloco.hora_fim}`;
    return variosGrupos ? `${horario} (grupo ${bloco.grupo})` : horario;
  });
}

// Linhas da tabela de detalhes comuns a todos os emails de reserva.
// Campos vazios (ex.: disciplina em TI) ficam de fora.
export function detalhesDaReserva(reserva) {
  const laboratorio = [reserva.laboratorio_nome, reserva.laboratorio_localizacao]
    .filter(Boolean)
    .join(' - ');
  const horarios = formatarHorarios(reserva.blocos);

  return [
    ['Laboratório', laboratorio],
    ['Curso', reserva.curso],
    ['Disciplina', reserva.disciplina],
    ['Horários', horarios.length > 0 ? horarios : null],
  ].filter(([, valor]) => Boolean(valor));
}
