import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getHomePath, hasPermission, useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';

// Sem login: manda para /login e lembra a página pedida.
// Logado, mas sem a permissão: manda para o painel do próprio perfil.
export function ProtectedRoute({ permissao }) {
  const { user, isAuthenticated, sessionExpired } = useSession();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to={sessionExpired ? ROUTES.LOGIN_SESSAO_EXPIRADA : ROUTES.LOGIN}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  if (permissao && !hasPermission(user.perfil, permissao)) {
    return <Navigate to={getHomePath(user.perfil)} replace />;
  }

  return <Outlet />;
}

// Login e cadastro: quem já está logado vai direto para o painel
export function PublicOnlyRoute() {
  const { user, isAuthenticated } = useSession();

  if (isAuthenticated) {
    return <Navigate to={getHomePath(user.perfil)} replace />;
  }

  return <Outlet />;
}

// "/painel" escolhe o painel pelo perfil
export function PainelRedirect() {
  const { user } = useSession();
  return <Navigate to={getHomePath(user.perfil)} replace />;
}
