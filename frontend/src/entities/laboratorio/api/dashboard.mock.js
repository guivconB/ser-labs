import { isoDateFromToday } from '@/shared/lib/date.js';

// Dados de exemplo do dashboard de um laboratório (frame 358:763 do Figma, ainda um wireframe).
// São determinísticos: o mesmo laboratório e período sempre devolvem os mesmos números.
const DOCENTES = ['Prof. Diego', 'Profa. Marina', 'Prof. Rafael', 'Profa. Helena', 'Prof. Bruno'];
const HORARIOS = ['07:30', '13:00', '18:30', '20:20'];
const DISCIPLINAS = ['Banco de Dados', 'Anatomia Humana', 'Farmacologia', 'Redes', 'Microbiologia'];

// Quantos agendamentos cada posição do ranking recebe em cada período. A semana soma 5, o mesmo
// número de itens da lista "Agendamentos da semana"; o mês é quatro semanas; o dia é só um.
const PESOS_PROFESSORES = { DIA: [1, 0, 0, 0, 0], SEMANA: [2, 1, 1, 1, 0], MES: [8, 4, 4, 4, 0] };
const PESOS_HORARIOS = { DIA: [1, 0, 0, 0], SEMANA: [2, 1, 1, 1], MES: [8, 4, 4, 4] };

function montarRanking(rotulos, pesos, deslocamento, montarItem) {
  return rotulos
    .map((rotulo, indice) =>
      montarItem(rotulo, indice, pesos[(indice + deslocamento) % rotulos.length]),
    )
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function buildMockDashboard(laboratorio, periodo) {
  const periodoValido = PESOS_PROFESSORES[periodo] ? periodo : 'SEMANA';
  const deslocamento = laboratorio.id % DOCENTES.length;

  const professores = montarRanking(
    DOCENTES,
    PESOS_PROFESSORES[periodoValido],
    deslocamento,
    (nome, indice, total) => ({ docente_id: 100 + indice, docente_nome: nome, total }),
  );

  const horarios = montarRanking(
    HORARIOS,
    PESOS_HORARIOS[periodoValido],
    deslocamento,
    (hora, _indice, total) => ({ hora_inicio: hora, total }),
  );

  // A semana é sempre a mesma, para a lista não mudar quando o período muda
  const agendamentosDaSemana = Array.from({ length: 5 }, (_, indice) => ({
    reserva_id: laboratorio.id * 100 + indice,
    data: isoDateFromToday(indice),
    hora_inicio: HORARIOS[(indice + deslocamento) % HORARIOS.length],
    hora_fim: '--:--',
    docente_nome: DOCENTES[(indice + deslocamento) % DOCENTES.length],
    disciplina: DISCIPLINAS[(indice + deslocamento) % DISCIPLINAS.length],
    status: indice === 4 ? 'PENDENTE' : 'APROVADA',
  })).map((item) => ({ ...item, hora_fim: somarMinutos(item.hora_inicio, 100) }));

  return {
    laboratorio: {
      id: laboratorio.id,
      nome: laboratorio.nome,
      localizacao: laboratorio.localizacao,
      area_codigo: laboratorio.area_codigo,
    },
    periodo,
    total_agendamentos: professores.reduce((soma, item) => soma + item.total, 0),
    professores_frequentes: professores,
    horarios_mais_solicitados: horarios,
    agendamentos_semana: agendamentosDaSemana,
  };
}

// '18:30' + 100 minutos = '20:10' (duas aulas de 50 minutos)
function somarMinutos(hora, minutos) {
  const [horas, mins] = hora.split(':').map(Number);
  const total = horas * 60 + mins + minutos;
  const hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
