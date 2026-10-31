import { hasPermission } from './permissions.js';
import { useSession } from './useSession.js';

// true se o usuário logado tiver a permissão
export function usePermission(permissao) {
  const { user } = useSession();
  return hasPermission(user?.perfil, permissao);
}
