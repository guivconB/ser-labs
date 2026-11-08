import { useLocation, useNavigate } from 'react-router-dom';
import { getHomePath, useSession } from '@/entities/user';
import { LoginForm } from '@/features/login';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

const REGISTER_PATH = '/registrar';
// Ainda não existe a tela de recuperação de senha
const FORGOT_PASSWORD_PATH = '/esqueci-senha';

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
        registerPath={REGISTER_PATH}
        forgotPasswordPath={FORGOT_PASSWORD_PATH}
        onLoggedIn={handleLoggedIn}
      />
    </AuthLayout>
  );
}
