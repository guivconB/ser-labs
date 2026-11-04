import { usePermission } from '../model/usePermission.js';

// Mostra o conteúdo só para quem tem a permissão.
// Uso: <Can permissao={PERMISSOES.APROVAR_AGENDAMENTOS}>...</Can>
export function Can({ permissao, fallback = null, children }) {
  return usePermission(permissao) ? children : fallback;
}
