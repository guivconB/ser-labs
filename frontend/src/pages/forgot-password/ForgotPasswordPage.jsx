import { ForgotPasswordForm } from '@/features/reset-password';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

export function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <ForgotPasswordForm loginPath={ROUTES.LOGIN} />
    </AuthLayout>
  );
}
