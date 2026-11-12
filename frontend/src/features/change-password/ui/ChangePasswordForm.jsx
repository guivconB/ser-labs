import { useState } from 'react';
import { changeOwnPassword } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import {
  SENHA_ATUAL_TERMO,
  mapearErroDoBackend,
  validateChangePassword,
} from '../model/validation.js';
import { MODO } from '../model/modo.js';
import { PasswordField } from './PasswordField.jsx';
import './ChangePasswordForm.css';

const INITIAL_VALUES = { senhaAtual: '', senhaNova: '', confirmarSenha: '' };

// onChanged roda depois de a senha ser trocada no backend. Os campos são limpos em seguida.
// onSignOut só aparece como botão "Sair" no primeiro acesso.
export function ChangePasswordForm({ modo = MODO.PRIMEIRO_ACESSO, onChanged, onSignOut }) {
  const emConta = modo === MODO.CONTA;
  const termo = emConta ? SENHA_ATUAL_TERMO.CONTA : SENHA_ATUAL_TERMO.PRIMEIRO_ACESSO;

  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    const formErrors = validateChangePassword(values, termo);
    setErrors(formErrors);
    setSubmitError('');

    if (Object.keys(formErrors).length > 0) return;

    setSubmitting(true);
    try {
      await changeOwnPassword({ senha_atual: values.senhaAtual, senha_nova: values.senhaNova });
      setValues(INITIAL_VALUES);
      setErrors({});
      await onChanged?.();
    } catch (error) {
      const { field, message } = mapearErroDoBackend(error);
      if (field) {
        setErrors({ [field]: message });
      } else {
        setSubmitError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const formulario = (
    <form className="change-password__form" onSubmit={handleSubmit} noValidate>
      <PasswordField
        label={emConta ? 'Senha atual' : 'Senha temporária'}
        autoComplete="current-password"
        autoFocus={!emConta}
        {...getFieldProps('senhaAtual')}
      />
      <PasswordField
        label="Nova senha"
        autoComplete="new-password"
        {...getFieldProps('senhaNova')}
      />
      <PasswordField
        label="Confirmar nova senha"
        autoComplete="new-password"
        {...getFieldProps('confirmarSenha')}
      />

      {submitError && (
        <p className="change-password__error" role="alert">
          {submitError}
        </p>
      )}

      <div className="change-password__actions">
        <Button type="submit" loading={submitting} disabled={submitting}>
          {emConta ? 'Alterar senha' : 'Salvar nova senha'}
        </Button>
        {!emConta && (
          <Button variant="outline" onClick={onSignOut} disabled={submitting}>
            Sair
          </Button>
        )}
      </div>
    </form>
  );

  if (emConta) return formulario;

  return (
    <Card className="change-password">
      <header className="change-password__header">
        <h1 className="change-password__title">Defina sua senha</h1>
        <p className="change-password__lead">
          Você entrou com uma senha temporária. Escolha uma senha só sua para continuar.
        </p>
      </header>

      {formulario}
    </Card>
  );
}
