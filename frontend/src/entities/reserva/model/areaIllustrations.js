/**
 * Espaço reservado para as ilustrações de área dos cards (O4 — Figma Frame 68 Saúde / Frame 69 TI).
 *
 * Os arquivos ainda não foram exportados para `frontend/src/shared/assets/`.
 * Quando forem adicionados em `shared/assets/areas/`, basta importá-los e registrá-los aqui.
 */
export const AREA_ILLUSTRATIONS = Object.freeze({
  SAUDE: null,
  TI: null,
});

export function getAreaIllustration(areaCodigo) {
  if (!areaCodigo) return null;
  return AREA_ILLUSTRATIONS[String(areaCodigo).toUpperCase()] ?? null;
}
