import { useNavigate } from 'react-router-dom';
import { LoginForm } from '@/features/login';
import { AuthLayout } from '@/widgets/auth-layout';

const REGISTER_PATH = '/registrar';
// Ainda não existe a tela de recuperação de senha
const FORGOT_PASSWORD_PATH = '/esqueci-senha';
// Ainda não existe a tela principal; por enquanto volta para a página inicial
const HOME_PATH = '/';

export function LoginPage() {
  const navigate = useNavigate();

  return (
    <AuthLayout>
      <LoginForm
        registerPath={REGISTER_PATH}
        forgotPasswordPath={FORGOT_PASSWORD_PATH}
        onLoggedIn={() => navigate(HOME_PATH)}
      />
    </AuthLayout>
  );
}
