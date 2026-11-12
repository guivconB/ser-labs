import { ROUTES } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { AuthLayout } from '@/widgets/auth-layout';
import './SemPermissaoPage.css';

/**
 * Página 403 exibida quando um usuário autenticado tenta acessar um recurso
 * sem ter a permissão necessária.
 */
export function SemPermissaoPage() {
  return (
    <AuthLayout>
      <Card className="sem-permissao">
        <h1 className="sem-permissao__title">403 - Acesso não permitido</h1>
        <p className="sem-permissao__text">
          Você não tem permissão para acessar esta página. Se acredita que isso é um engano, procure
          a Coordenação.
        </p>
        <Button to={ROUTES.PAINEL} variant="primary" className="sem-permissao__btn">
          Ir para o painel
        </Button>
      </Card>
    </AuthLayout>
  );
}
