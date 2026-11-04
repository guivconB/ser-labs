import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { SelectField, TextField } from '@/shared/ui/Field';
import { CARGOS } from '../model/cargos.js';
import { LAST_STEP, STEP_FIELDS } from '../model/validation.js';
import { useRegisterForm } from '../model/useRegisterForm.js';
import './RegisterForm.css';

function BackIcon() {
  return (
    <svg width="8" height="13" viewBox="0 0 8 13" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M6.5 1.5L1.5 6.5l5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NameRoleStep({ field }) {
  return (
    <>
      <TextField label="Nome" autoComplete="name" autoFocus {...field('nome')} />
      <SelectField label="Cargo" options={CARGOS} {...field('cargo')} />
    </>
  );
}

function CredentialsStep({ field }) {
  return (
    <>
      <TextField label="Email" type="email" autoComplete="email" autoFocus {...field('email')} />
      <TextField label="Senha" type="password" autoComplete="new-password" {...field('senha')} />
      <TextField
        label="Confirmar senha"
        type="password"
        autoComplete="new-password"
        {...field('confirmarSenha')}
      />
      <p className="register__note">
        Por questões de logística, é <strong>recomendado</strong> uso dos dados da sua{' '}
        <strong>conta institucional.</strong>
      </p>
    </>
  );
}

function InstitutionStep({ field }) {
  return (
    <>
      <TextField
        label="Código da Instituição"
        autoComplete="off"
        autoFocus
        {...field('codigoInstituicao')}
      />
      <p className="register__note">
        Caso não tenha acesso ao Código da Instituição busque informação com os{' '}
        <strong>técnicos dos laboratórios</strong> da sua instituição.
      </p>
    </>
  );
}

const STEPS = [NameRoleStep, CredentialsStep, InstitutionStep];

export function RegisterForm({ loginPath, onBackFromFirstStep, onRegistered }) {
  const { step, submitting, submitError, getFieldProps, next, back } = useRegisterForm({
    onSuccess: onRegistered,
  });
  const CurrentStep = STEPS[step];
  const isLastStep = step === LAST_STEP;

  function handleBack() {
    if (!back()) onBackFromFirstStep();
  }

  function handleSubmit(event) {
    event.preventDefault();
    next();
  }

  return (
    <Card className="register">
      <header className="register__header">
        <button type="button" className="register__back" onClick={handleBack}>
          <BackIcon />
          Voltar
        </button>
        <h1 className="register__title">Registrar</h1>
      </header>

      <Link to={loginPath} className="register__login-link">
        Já possui uma conta?
      </Link>

      <form className="register__form" onSubmit={handleSubmit} noValidate>
        <p className="sr-only">
          Etapa {step + 1} de {STEP_FIELDS.length}
        </p>

        {/* key reinicia o foco automático a cada etapa */}
        <CurrentStep key={step} field={getFieldProps} />

        {submitError && (
          <p className="register__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="register__actions">
          <Button type="submit" disabled={submitting}>
            {isLastStep ? 'Registrar' : 'Confirmar'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
