import { useLocation, useNavigate } from 'react-router-dom';
import { getHomePath, useSession } from '@/entities/user';
import { LoginForm } from '@/features/login';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useSession();

  function handleLoggedIn(loginResponse) {
    const { user } = signIn(loginResponse);
    // Volta para a página que a pessoa tentou abrir antes do login, se houver
    const from = location.state?.from;
    navigate(from?.startsWith(ROUTES.PAINEL) ? from : getHomePath(user.perfil), { replace: true });
  }

  return (
    <AuthLayout>
      <LoginForm
        registerPath={ROUTES.REGISTRAR}
        forgotPasswordPath={ROUTES.ESQUECI_SENHA}
        onLoggedIn={handleLoggedIn}
      />
    </AuthLayout>
  );
}
