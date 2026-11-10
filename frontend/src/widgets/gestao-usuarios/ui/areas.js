// Centraliza as áreas conhecidas do SERLabs enquanto @/entities/area não existe nesta branch.
// trocar por getAreas() quando entities/area entrar
export const AREAS = [
  { id: 1, codigo: 'SAUDE', nome: 'Saúde' },
  { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' },
];

export const OPCOES_AREA = AREAS.map((area) => ({
  value: String(area.id),
  label: area.nome,
}));

export const MAPA_AREAS = Object.fromEntries(AREAS.map((area) => [area.id, area.nome]));

export function getArea(areaId) {
  if (!areaId) return null;
  return AREAS.find((area) => area.id === Number(areaId)) ?? null;
}

export function formatArea(areaId) {
  if (!areaId) return '—';
  return MAPA_AREAS[Number(areaId)] ?? '—';
}
