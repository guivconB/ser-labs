import { useNavigate, useSearchParams } from 'react-router-dom';
import { ResetPasswordForm } from '@/features/reset-password';
import { ROUTES } from '@/shared/config/routes.js';
import { useToast } from '@/shared/ui/Toast';
import { AuthLayout } from '@/widgets/auth-layout';

// Destino do link enviado por email: /redefinir-senha?token=...
export function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  function handleDone() {
    toast.success('Senha redefinida! Entre com a nova senha.');
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <AuthLayout>
      <ResetPasswordForm
        token={token}
        forgotPasswordPath={ROUTES.ESQUECI_SENHA}
        loginPath={ROUTES.LOGIN}
        onDone={handleDone}
      />
    </AuthLayout>
  );
}
