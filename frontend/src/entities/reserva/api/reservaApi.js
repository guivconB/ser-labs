import { mockResponse } from '@/shared/api';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { buildMockReservas } from './reservas.mock.js';

// Por enquanto tudo vem dos mocks. Ao conectar, troque o corpo de cada função pela chamada real
// (o endpoint previsto está no comentário) sem mudar o nome nem o formato do retorno.

const porDataHora = (a, b) =>
  `${a.data} ${a.hora_inicio}`.localeCompare(`${b.data} ${b.hora_inicio}`);

// GET /api/reservas?docente=me&periodo=proximas  (ainda não existe no backend)
export function getMinhasReservas(docenteId) {
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data >= hoje && r.status !== 'CANCELADA')
      .sort(porDataHora),
  );
}

// GET /api/reservas?docente=me&periodo=historico  (ainda não existe no backend)
export function getHistorico(docenteId) {
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data < hoje)
      .sort((a, b) => porDataHora(b, a)),
  );
}

// GET /api/reservas?status=PENDENTE  (ainda não existe no backend; Técnico e Coordenação)
export function getReservasPendentes() {
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.status === 'PENDENTE')
      .sort(porDataHora),
  );
}
