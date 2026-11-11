import { useState } from 'react';
import { changeOwnPassword } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { TextField } from '@/shared/ui/Field';
import { validateChangePassword } from '../model/validation.js';
import './ChangePasswordForm.css';

const INITIAL_VALUES = { senhaAtual: '', senhaNova: '', confirmarSenha: '' };

export function ChangePasswordForm({ onChanged, onSignOut }) {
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
    const formErrors = validateChangePassword(values);
    setErrors(formErrors);
    setSubmitError('');

    if (Object.keys(formErrors).length > 0) return;

    setSubmitting(true);
    try {
      await changeOwnPassword({ senha_atual: values.senhaAtual, senha_nova: values.senhaNova });
      await onChanged?.();
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="change-password">
      <header className="change-password__header">
        <h1 className="change-password__title">Defina sua senha</h1>
        <p className="change-password__lead">
          Você entrou com uma senha temporária. Escolha uma senha só sua para continuar.
        </p>
      </header>

      <form className="change-password__form" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Senha temporária"
          type="password"
          autoComplete="current-password"
          autoFocus
          {...getFieldProps('senhaAtual')}
        />
        <TextField
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          {...getFieldProps('senhaNova')}
        />
        <TextField
          label="Confirmar nova senha"
          type="password"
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
            Salvar nova senha
          </Button>
          <Button variant="outline" onClick={onSignOut} disabled={submitting}>
            Sair
          </Button>
        </div>
      </form>
    </Card>
  );
}
