import { useNavigate } from 'react-router-dom';
import { RegisterForm, RegistroIndisponivel } from '@/features/register';
import { ROUTES } from '@/shared/config/routes.js';
import { AuthLayout } from '@/widgets/auth-layout';

// O backend só cria contas via Coordenação (POST /api/users). Troque para true quando
// POST /api/users/register existir; até lá o formulário público não é exibido.
export const AUTOCADASTRO_HABILITADO = false;

export function RegisterPage() {
  const navigate = useNavigate();

  return (
    <AuthLayout>
      {AUTOCADASTRO_HABILITADO ? (
        <RegisterForm
          loginPath={ROUTES.LOGIN}
          onBackFromFirstStep={() => navigate(ROUTES.LOGIN)}
          onRegistered={() => navigate(ROUTES.LOGIN)}
        />
      ) : (
        <RegistroIndisponivel loginPath={ROUTES.LOGIN} />
      )}
    </AuthLayout>
  );
}
