import { useNavigate } from 'react-router-dom';
import { RegisterForm } from '@/features/register';
import { AuthLayout } from '@/widgets/auth-layout';

const LOGIN_PATH = '/login';

export function RegisterPage() {
  const navigate = useNavigate();

  return (
    <AuthLayout>
      <RegisterForm
        loginPath={LOGIN_PATH}
        onBackFromFirstStep={() => navigate(LOGIN_PATH)}
        onRegistered={() => navigate(LOGIN_PATH)}
      />
    </AuthLayout>
  );
}
