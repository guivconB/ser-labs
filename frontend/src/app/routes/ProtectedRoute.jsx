import { lazy } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getHomePath, hasPermission, useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { DelayedLoadingScreen } from '@/shared/ui/LoadingScreen';

const SemPermissaoPage = lazy(() =>
  import('@/pages/sem-permissao').then((module) => ({ default: module.SemPermissaoPage })),
);

// Sem login: manda para /login e lembra a página pedida.
// Logado, mas sem a permissão: exibe a página 403 com aviso amigável.
export function ProtectedRoute({ permissao, allowPendingPassword = false }) {
  const { user, isAuthenticated, isRestoring, sessionExpired } = useSession();
  const location = useLocation();

  if (isRestoring) {
    return <DelayedLoadingScreen label="Restaurando sessão…" />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={sessionExpired ? ROUTES.LOGIN_SESSAO_EXPIRADA : ROUTES.LOGIN}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  // Senha temporária: só a tela de troca fica liberada até a pessoa definir a própria senha
  if (user.must_change_password && !allowPendingPassword) {
    return <Navigate to={ROUTES.TROCAR_SENHA} replace />;
  }

  if (permissao && !hasPermission(user.perfil, permissao)) {
    return <SemPermissaoPage />;
  }

  return <Outlet />;
}

// Login e cadastro: quem já está logado vai direto para o painel
export function PublicOnlyRoute() {
  const { user, isAuthenticated, isRestoring } = useSession();

  if (isRestoring) {
    return <DelayedLoadingScreen label="Restaurando sessão…" />;
  }

  if (isAuthenticated) {
    const destino = user.must_change_password ? ROUTES.TROCAR_SENHA : getHomePath(user.perfil);
    return <Navigate to={destino} replace />;
  }

  return <Outlet />;
}

// "/painel" escolhe o painel pelo perfil
export function PainelRedirect() {
  const { user } = useSession();
  return <Navigate to={getHomePath(user.perfil)} replace />;
}
