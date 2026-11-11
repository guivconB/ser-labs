// Áreas padrão usadas como fallback enquanto GET /api/areas não responde (ou se falhar).
export const AREAS_PADRAO = [
  { id: 1, codigo: 'SAUDE', nome: 'Saúde' },
  { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' },
];

export function montarOpcoesArea(areas = AREAS_PADRAO) {
  return areas.map((area) => ({ value: String(area.id), label: area.nome }));
}

// Cria as funções de consulta sobre a lista de áreas vigente.
export function criarLookupAreas(areas = AREAS_PADRAO) {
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
