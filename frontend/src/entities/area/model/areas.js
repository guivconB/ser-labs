/**
 * Helper puro para buscar uma área por seu código ('SAUDE' | 'TI')
 * em uma lista de áreas, evitando buscas repetidas no Wizard.
 *
 * @param {Array} areas - Lista de áreas retornada por getAreas()
 * @param {string} codigo - Código da área buscada ('SAUDE' | 'TI')
 * @returns {Object|null} Objeto da área encontrada ou null se não encontrada
 */
export function getAreaPorCodigo(areas, codigo) {
  if (!Array.isArray(areas) || !codigo) return null;
  return areas.find((area) => area.codigo === codigo) ?? null;
}
