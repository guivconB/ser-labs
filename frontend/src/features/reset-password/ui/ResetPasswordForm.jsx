import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { PasswordField } from '@/shared/ui/Field';
import { resetPassword } from '../api/resetPassword.js';
import { mapearErroDoBackend, validateNewPassword } from '../model/validation.js';
import './ResetPassword.css';

const INITIAL_VALUES = { senhaNova: '', confirmarSenha: '' };

// Tela de destino do link enviado por email. `token` vem da URL; sem ele, ou quando o backend
// diz que o link não vale mais, a tela oferece pedir um link novo.
// onDone roda depois de a senha ser trocada.
export function ResetPasswordForm({ token, forgotPasswordPath, loginPath, onDone }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [linkInvalido, setLinkInvalido] = useState(!token);

  function getFieldProps(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event) => {
        setValues((current) => ({ ...current, [name]: event.target.value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formErrors = validateNewPassword(values);
    setErrors(formErrors);
    setSubmitError('');

    if (Object.keys(formErrors).length > 0) return;

    setSubmitting(true);
    try {
      await resetPassword({ token, senhaNova: values.senhaNova });
      setValues(INITIAL_VALUES);
      await onDone?.();
    } catch (error) {
      const resultado = mapearErroDoBackend(error);
      if (resultado.linkInvalido) {
        setLinkInvalido(true);
      } else if (resultado.field) {
        setErrors({ [resultado.field]: resultado.message });
      } else {
        setSubmitError(resultado.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (linkInvalido) {
    return (
      <Card className="reset-password">
        <header className="reset-password__header" role="alert">
          <h1 className="reset-password__title">Link inválido</h1>
          <p className="reset-password__lead">
            Este link de redefinição não vale mais: ele expira em 60 minutos e só pode ser usado uma
            vez.
          </p>
        </header>

        <div className="reset-password__actions">
          <Button to={forgotPasswordPath}>Pedir um novo link</Button>
        </div>
        <Link to={loginPath} className="reset-password__back">
          Voltar para o login
        </Link>
      </Card>
    );
  }

  return (
    <Card className="reset-password">
      <header className="reset-password__header">
        <h1 className="reset-password__title">Criar nova senha</h1>
        <p className="reset-password__lead">Escolha a senha que você vai usar para entrar.</p>
      </header>

      <form className="reset-password__form" onSubmit={handleSubmit} noValidate>
        <PasswordField
          label="Nova senha"
          autoComplete="new-password"
          autoFocus
          {...getFieldProps('senhaNova')}
        />
        <PasswordField
          label="Confirmar nova senha"
          autoComplete="new-password"
          {...getFieldProps('confirmarSenha')}
        />

        {submitError && (
          <p className="reset-password__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="reset-password__actions">
          <Button type="submit" loading={submitting} disabled={submitting}>
            Salvar nova senha
          </Button>
        </div>
      </form>

      <Link to={loginPath} className="reset-password__back">
        Voltar para o login
      </Link>
    </Card>
  );
}
