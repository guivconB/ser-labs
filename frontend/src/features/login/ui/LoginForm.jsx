import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { TextField } from '@/shared/ui/Field';
import { useLoginForm } from '../model/useLoginForm.js';
import './LoginForm.css';

export function LoginForm({ registerPath, forgotPasswordPath, onLoggedIn, notice }) {
  const { submitting, submitError, getFieldProps, submit } = useLoginForm({
    onSuccess: onLoggedIn,
  });

  function handleSubmit(event) {
    event.preventDefault();
    submit();
  }

  return (
    <Card className="login">
      <header className="login__header">
        <h1 className="login__title">Entrar</h1>
      </header>

      {notice && (
        <p className="login__notice" role="status">
          {notice}
        </p>
      )}

      <Link to={registerPath} className="login__register-link">
        Primeira vez?
      </Link>

      <form className="login__form" onSubmit={handleSubmit} noValidate>
        <TextField label="Email" type="email" autoComplete="email" {...getFieldProps('email')} />
        <div className="login__password">
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            {...getFieldProps('senha')}
          />
          <Link to={forgotPasswordPath} className="login__forgot">
            Esqueci a senha
          </Link>
        </div>

        {submitError && (
          <p className="login__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="login__actions">
          <Button type="submit" disabled={submitting}>
            Entrar
          </Button>
        </div>
      </form>
    </Card>
  );
}
