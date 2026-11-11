// As áreas vêm sempre de GET /api/areas (getAreas). Não há lista de reserva com ids fixos:
// se a busca falhar, o cadastro de Técnico avisa em vez de supor ids que podem não existir.
export function montarOpcoesArea(areas = []) {
  return areas.map((area) => ({ value: String(area.id), label: area.nome }));
}

// Cria as funções de consulta sobre a lista de áreas vigente.
export function criarLookupAreas(areas = []) {
  const porId = new Map(areas.map((area) => [Number(area.id), area]));

  function getArea(areaId) {
    if (!areaId) return null;
    return porId.get(Number(areaId)) ?? null;
  }

  function formatArea(areaId) {
    return getArea(areaId)?.nome ?? '—';
  }

  return { getArea, formatArea };
}
