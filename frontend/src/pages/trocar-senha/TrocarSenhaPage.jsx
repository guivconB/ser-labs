import { useNavigate } from 'react-router-dom';
import { getHomePath, useSession } from '@/entities/user';
import { ChangePasswordForm } from '@/features/change-password';
import { ROUTES } from '@/shared/config/routes.js';
import { useToast } from '@/shared/ui/Toast';
import { AuthLayout } from '@/widgets/auth-layout';

export function TrocarSenhaPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, signOut, completePasswordChange } = useSession();

  function handleChanged() {
    completePasswordChange();
    toast.success('Senha alterada com sucesso!');
    navigate(getHomePath(user.perfil), { replace: true });
  }

  function handleSignOut() {
    signOut();
    navigate(ROUTES.LOGIN, { replace: true });
  }

  return (
    <AuthLayout>
      <ChangePasswordForm onChanged={handleChanged} onSignOut={handleSignOut} />
    </AuthLayout>
  );
}
