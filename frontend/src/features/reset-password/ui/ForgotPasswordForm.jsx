import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { TextField } from '@/shared/ui/Field';
import { requestPasswordReset } from '../api/resetPassword.js';
import { validateEmail } from '../model/validation.js';
import './ResetPassword.css';

// Pede o email e dispara o link de redefinição. Depois do envio a tela mostra sempre a mesma
// confirmação, exista ou não uma conta com aquele email.
export function ForgotPasswordForm({ loginPath }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const emailError = validateEmail(email);
    setError(emailError);
    setSubmitError('');

    if (emailError) return;

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setEnviado(true);
    } catch (requestError) {
      setSubmitError(
        requestError?.message || 'Não foi possível enviar o link. Tente novamente em instantes.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (enviado) {
    return (
      <Card className="reset-password">
        <header className="reset-password__header" role="status">
          <h1 className="reset-password__title">Confira seu e-mail</h1>
          <p className="reset-password__lead">
            Se <strong>{email.trim()}</strong> estiver cadastrado, enviamos um link para criar uma
            nova senha. Ele vale por 60 minutos.
          </p>
          <p className="reset-password__lead">
            Não chegou? Olhe a caixa de spam ou procure a Coordenação do seu laboratório.
          </p>
        </header>

        <Link to={loginPath} className="reset-password__back">
          Voltar para o login
        </Link>
      </Card>
    );
  }

  return (
    <Card className="reset-password">
      <header className="reset-password__header">
        <h1 className="reset-password__title">Esqueci a senha</h1>
        <p className="reset-password__lead">
          Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.
        </p>
      </header>

      <form className="reset-password__form" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          autoFocus
          value={email}
          error={error}
          onChange={(event) => {
            setEmail(event.target.value);
            setError('');
          }}
        />

        {submitError && (
          <p className="reset-password__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="reset-password__actions">
          <Button type="submit" loading={submitting} disabled={submitting}>
            Enviar link
          </Button>
        </div>
      </form>

      <Link to={loginPath} className="reset-password__back">
        Voltar para o login
      </Link>
    </Card>
  );
}
