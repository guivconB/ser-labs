import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes.js';
import { Card } from '@/shared/ui/Card';
import { AuthLayout } from '@/widgets/auth-layout';
import './ForgotPasswordPage.css';

// Na versão atual a redefinição de senha é feita pela Coordenação.
export function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <Card className="forgot">
        <h1 className="forgot__title">Esqueci a senha</h1>
        <p className="forgot__text">
          Para redefinir sua senha, procure a Coordenação do seu laboratório.
        </p>
        <Link to={ROUTES.LOGIN} className="forgot__back">
          Voltar para o login
        </Link>
      </Card>
    </AuthLayout>
  );
}
