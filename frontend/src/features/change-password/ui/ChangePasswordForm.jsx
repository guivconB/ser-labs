import { useState } from 'react';
import { changeOwnPassword, registrarConsentimentoLgpd } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { PasswordField } from '@/shared/ui/Field';
import {
  SENHA_ATUAL_TERMO,
  mapearErroDoBackend,
  validateChangePassword,
} from '../model/validation.js';
import { MODO } from '../model/modo.js';
import './ChangePasswordForm.css';

const INITIAL_VALUES = { senhaAtual: '', senhaNova: '', confirmarSenha: '' };

// onChanged roda depois de a senha ser trocada no backend. Os campos são limpos em seguida.
// onSignOut só aparece como botão "Sair" no primeiro acesso.
export function ChangePasswordForm({ modo = MODO.PRIMEIRO_ACESSO, onChanged, onSignOut }) {
  const emConta = modo === MODO.CONTA;
  const termo = emConta ? SENHA_ATUAL_TERMO.CONTA : SENHA_ATUAL_TERMO.PRIMEIRO_ACESSO;

  const [values, setValues] = useState(INITIAL_VALUES);
  const [aceiteTermos, setAceiteTermos] = useState(false);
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
    if (!emConta && !aceiteTermos) {
      formErrors.aceiteTermos =
        'Você precisa aceitar os Termos de Uso e a Política de Privacidade para continuar.';
    }
    setErrors(formErrors);
    setSubmitError('');

    if (Object.keys(formErrors).length > 0) return;

    setSubmitting(true);
    try {
      await changeOwnPassword({ senha_atual: values.senhaAtual, senha_nova: values.senhaNova });
      if (!emConta) {
        await registrarConsentimentoLgpd();
      }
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

      {!emConta && (
        <div className="change-password__lgpd">
          <label className="change-password__lgpd-label" htmlFor="primeiro-acesso-aceite-lgpd">
            <input
              id="primeiro-acesso-aceite-lgpd"
              type="checkbox"
              checked={aceiteTermos}
              onChange={(event) => {
                setAceiteTermos(event.target.checked);
                setErrors((current) => ({ ...current, aceiteTermos: undefined }));
              }}
            />
            <span>
              Li e aceito os{' '}
              <a href={ROUTES.TERMOS_USO} target="_blank" rel="noopener noreferrer">
                Termos de Uso
              </a>{' '}
              e a{' '}
              <a href={ROUTES.POLITICA_PRIVACIDADE} target="_blank" rel="noopener noreferrer">
                Política de Privacidade
              </a>
              .
            </span>
          </label>
          {errors.aceiteTermos && (
            <p className="change-password__lgpd-erro" role="alert">
              {errors.aceiteTermos}
            </p>
          )}
        </div>
      )}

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
