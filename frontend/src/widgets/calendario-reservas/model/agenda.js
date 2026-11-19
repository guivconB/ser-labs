// Regras puras do calendário de reservas: nada de React nem de rede.
// Todo dia é uma string 'YYYY-MM-DD' (nunca new Date('YYYY-MM-DD') nem toISOString: dá o dia errado
// no fuso do Brasil à noite).

export const FILTRO_TODOS = 'TODOS';

// Só reserva pendente ou aprovada ocupa o laboratório (o backend usa a mesma regra na disponibilidade)
export const STATUS_QUE_OCUPAM = Object.freeze(['PENDENTE', 'APROVADA']);

const LIMITE_MANHA_MIN = 13 * 60; // turno da tarde começa às 13:00
const LIMITE_TARDE_MIN = 18 * 60 + 30; // turno da noite começa às 18:30

const RANK_TURNO = { LIVRE: 0, QUASE_OCUPADO: 1, OCUPADO: 2 };

function minutos(hora) {
  const [h, m] = String(hora ?? '')
    .slice(0, 5)
    .split(':')
    .map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

// Em qual turno o bloco cai, pelo horário de início
export function turnoDaHora(hora) {
  const total = minutos(hora);
  if (total === null || total < LIMITE_MANHA_MIN) return 'MANHA';
  if (total < LIMITE_TARDE_MIN) return 'TARDE';
  return 'NOITE';
}

function dia(valor) {
  return String(valor ?? '').slice(0, 10);
}

function primeiroNaoVazio(...valores) {
  return valores.find((valor) => valor != null && valor !== '') ?? null;
}

// GET /api/reservations (Técnico e Coordenação): uma reserva traz vários blocos em `horarios`.
// Vira uma linha por bloco, que é o que ocupa o laboratório em cada dia.
export function itensDeReservas(reservas) {
  if (!Array.isArray(reservas)) return [];

  return reservas.flatMap((reserva) => {
    const blocos =
      Array.isArray(reserva.horarios) && reserva.horarios.length > 0
        ? reserva.horarios
        : [{ data: reserva.data, hora_inicio: reserva.hora_inicio, hora_fim: reserva.hora_fim }];

    return blocos
      .filter((bloco) => dia(bloco.data))
      .map((bloco, indice) => ({
        chave: `r${reserva.id}-${bloco.bloco_id ?? bloco.grupo ?? indice}`,
        reserva_id: reserva.id,
        bloco_id: bloco.bloco_id ?? null,
        codigo: reserva.codigo ?? null,
        data: dia(bloco.data),
        hora_inicio: String(bloco.hora_inicio ?? '').slice(0, 5),
        hora_fim: String(bloco.hora_fim ?? '').slice(0, 5),
        laboratorio_id: primeiroNaoVazio(reserva.laboratorio_id, reserva.laboratorio?.id),
        laboratorio_nome: primeiroNaoVazio(reserva.laboratorio_nome, reserva.laboratorio?.nome),
        area: primeiroNaoVazio(reserva.area, reserva.area_codigo, reserva.laboratorio?.area_codigo),
        status: reserva.status,
        docente_id: reserva.docente_id ?? null,
        docente_nome: reserva.docente_nome ?? null,
        disciplina: reserva.disciplina ?? null,
        curso: reserva.curso ?? null,
        situacao_aula: bloco.situacao_aula ?? null,
      }));
  });
}

// GET /api/reservations/mine (Docente): cada linha já é um bloco
export function itensDeMinhasReservas(blocos) {
  if (!Array.isArray(blocos)) return [];

  return blocos
    .filter((bloco) => dia(bloco.data))
    .map((bloco, indice) => ({
      chave: `m${bloco.id}-${bloco.bloco_id ?? indice}`,
      reserva_id: bloco.id,
      bloco_id: bloco.bloco_id ?? null,
      codigo: bloco.codigo ?? null,
      data: dia(bloco.data),
      hora_inicio: String(bloco.hora_inicio ?? '').slice(0, 5),
      hora_fim: String(bloco.hora_fim ?? '').slice(0, 5),
      laboratorio_id: primeiroNaoVazio(bloco.laboratorio_id, bloco.laboratorio?.id),
      laboratorio_nome: primeiroNaoVazio(bloco.laboratorio_nome, bloco.laboratorio?.nome),
      area: primeiroNaoVazio(bloco.area, bloco.laboratorio?.area_codigo),
      status: bloco.status,
      docente_id: bloco.docente_id ?? null,
      docente_nome: bloco.docente_nome ?? null,
      disciplina: bloco.disciplina ?? null,
      curso: bloco.curso ?? null,
      situacao_aula: bloco.situacao_aula ?? null,
    }));
}

// GET /api/laboratorios/:id/disponibilidade?data=: blocos ocupados de um laboratório num dia
export function itensDeDisponibilidade(blocos, laboratorio) {
  if (!Array.isArray(blocos)) return [];

  return blocos.map((bloco, indice) => ({
    chave: `d${laboratorio.id}-${bloco.id ?? indice}`,
    reserva_id: bloco.reserva_id ?? null,
    bloco_id: bloco.id ?? null,
    codigo: bloco.codigo ?? null,
    data: dia(bloco.data),
    hora_inicio: String(bloco.hora_inicio ?? '').slice(0, 5),
    hora_fim: String(bloco.hora_fim ?? '').slice(0, 5),
    laboratorio_id: laboratorio.id,
    laboratorio_nome: laboratorio.nome,
    area: laboratorio.area_codigo ?? null,
    status: bloco.status,
    docente_id: bloco.docente_id ?? null,
    docente_nome: bloco.docente_nome ?? null,
    disciplina: bloco.disciplina ?? null,
    curso: null,
    situacao_aula: null,
  }));
}

export function filtrarItens(itens, { laboratorioId = FILTRO_TODOS, area = FILTRO_TODOS } = {}) {
  return itens.filter(
    (item) =>
      STATUS_QUE_OCUPAM.includes(item.status) &&
      (laboratorioId === FILTRO_TODOS || String(item.laboratorio_id) === String(laboratorioId)) &&
      (area === FILTRO_TODOS || item.area === area),
  );
}

function porHorario(a, b) {
  return (
    a.hora_inicio.localeCompare(b.hora_inicio) ||
    String(a.laboratorio_nome ?? '').localeCompare(String(b.laboratorio_nome ?? ''), 'pt-BR')
  );
}

// Map 'YYYY-MM-DD' -> itens do dia, em ordem de horário
export function agruparPorDia(itens) {
  const mapa = new Map();
  itens.forEach((item) => {
    const lista = mapa.get(item.data) ?? [];
    lista.push(item);
    mapa.set(item.data, lista);
  });
  mapa.forEach((lista) => lista.sort(porHorario));
  return mapa;
}

// Map 'YYYY-MM-DD' -> { quantidade, turnos } para as marcas do calendário.
// Turno com reserva é OCUPADO, sem reserva é LIVRE (mesmas cores do TurnoDots do wizard).
export function marcadoresPorDia(mapaDeItens) {
  const marcadores = new Map();
  mapaDeItens.forEach((lista, iso) => {
    const turnos = { MANHA: 'LIVRE', TARDE: 'LIVRE', NOITE: 'LIVRE' };
    lista.forEach((item) => {
      turnos[turnoDaHora(item.hora_inicio)] = 'OCUPADO';
    });
    marcadores.set(iso, { quantidade: lista.length, turnos });
  });
  return marcadores;
}

// Junta a ocupação de vários laboratórios (cada um com { data, turnos }) pegando a pior de cada turno
export function mesclarDisponibilidades(listas) {
  const marcadores = new Map();

  listas.flat().forEach((registro) => {
    if (!registro?.data || !registro.turnos) return;
    const atual = marcadores.get(registro.data) ?? {
      quantidade: 0,
      turnos: { MANHA: 'LIVRE', TARDE: 'LIVRE', NOITE: 'LIVRE' },
    };

    ['MANHA', 'TARDE', 'NOITE'].forEach((turno) => {
      const novo = registro.turnos[turno] ?? 'LIVRE';
      if ((RANK_TURNO[novo] ?? 0) > (RANK_TURNO[atual.turnos[turno]] ?? 0)) {
        atual.turnos[turno] = novo;
      }
    });
    marcadores.set(registro.data, atual);
  });

  // Dia sem nenhum turno ocupado não ganha marca
  [...marcadores.entries()].forEach(([iso, marca]) => {
    if (Object.values(marca.turnos).every((status) => status === 'LIVRE')) marcadores.delete(iso);
  });
  return marcadores;
}
