export const AREA_LABEL = Object.freeze({
  SAUDE: 'Saúde',
  TI: 'Tecnologia',
});

export const FILTRO_TODAS_AS_AREAS = 'TODAS';

// Opções do filtro de área (usado no painel ao vivo e na grade de laboratórios)
export const FILTROS_DE_AREA = Object.freeze([
  { value: FILTRO_TODAS_AS_AREAS, label: 'Todos' },
  { value: 'SAUDE', label: AREA_LABEL.SAUDE },
  { value: 'TI', label: AREA_LABEL.TI },
]);

// Cada item precisa ter area_codigo (como os laboratórios do mock e do backend)
export function filtrarPorArea(laboratorios, area) {
  if (area === FILTRO_TODAS_AS_AREAS) return laboratorios;
  return laboratorios.filter((laboratorio) => laboratorio.area_codigo === area);
}
