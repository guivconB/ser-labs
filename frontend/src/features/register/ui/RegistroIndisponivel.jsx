import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui/Card';
import './RegisterForm.css';

// Aviso exibido no lugar do formulário enquanto o backend não tiver cadastro público.
export function RegistroIndisponivel({ loginPath }) {
  return (
    <Card className="register">
      <header className="register__header">
        <h1 className="register__title">Primeiro acesso</h1>
      </header>

      <p className="register__note" role="status">
        O cadastro é feito exclusivamente pela <strong>Coordenação acadêmica</strong>. Solicite a
        criação da sua conta e você receberá uma senha temporária para entrar.
      </p>

      <Link to={loginPath} className="register__login-link">
        Já recebi meu acesso
      </Link>
    </Card>
  );
}
