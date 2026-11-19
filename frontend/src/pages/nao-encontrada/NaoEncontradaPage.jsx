import { useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { AuthLayout } from '@/widgets/auth-layout';
import './NaoEncontradaPage.css';

/**
 * Página 404 exibida quando o endereço requisitado não existe.
 * O botão leva ao painel se houver sessão ativa, ou à página inicial (Intro).
 */
export function NaoEncontradaPage() {
  const { isAuthenticated } = useSession();
  const destino = isAuthenticated ? ROUTES.PAINEL : ROUTES.INTRO;

  return (
    <AuthLayout>
      <Card className="nao-encontrada">
        <h1 className="nao-encontrada__title">404 - Página não encontrada</h1>
        <p className="nao-encontrada__text">
          A página que você está procurando não existe ou foi movida.
        </p>
        <Button to={destino} variant="primary" className="nao-encontrada__btn">
          Ir para o início
        </Button>
      </Card>
    </AuthLayout>
  );
}
