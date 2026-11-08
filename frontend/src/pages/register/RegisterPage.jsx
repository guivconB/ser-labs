import { useNavigate } from 'react-router-dom';
import { RegisterForm } from '@/features/register';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

export function RegisterPage() {
  const navigate = useNavigate();

  return (
    <AuthLayout>
      <RegisterForm
        loginPath={ROUTES.LOGIN}
        onBackFromFirstStep={() => navigate(ROUTES.LOGIN)}
        onRegistered={() => navigate(ROUTES.LOGIN)}
      />
    </AuthLayout>
  );
}
