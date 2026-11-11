import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getHomePath, useSession } from '@/entities/user';
import { LoginForm } from '@/features/login';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

export const MENSAGEM_SESSAO_EXPIRADA =
  'Sua sessão expirou ou a conta foi inativada. Faça login novamente.';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useSession();
  const [searchParams] = useSearchParams();
  const sessaoExpirada = searchParams.get('expirado') === 'true';

  function handleLoggedIn(loginResponse) {
    const { user } = signIn(loginResponse);
    // Volta para a página que a pessoa tentou abrir antes do login, se houver
    const from = location.state?.from;
    if (user.must_change_password) {
      navigate(ROUTES.TROCAR_SENHA, { replace: true });
      return;
    }
    navigate(from?.startsWith(ROUTES.PAINEL) ? from : getHomePath(user.perfil), { replace: true });
  }

  return (
    <AuthLayout>
      <LoginForm
        registerPath={ROUTES.REGISTRAR}
        forgotPasswordPath={ROUTES.ESQUECI_SENHA}
        onLoggedIn={handleLoggedIn}
        notice={sessaoExpirada ? MENSAGEM_SESSAO_EXPIRADA : undefined}
      />
    </AuthLayout>
  );
}
