import { useState } from 'react';
import { registerUser } from '../api/registerUser.js';
import { LAST_STEP, validateField, validateStep } from './validation.js';

const INITIAL_VALUES = {
  nome: '',
  cargo: '',
  email: '',
  senha: '',
  confirmarSenha: '',
  codigoInstituicao: '',
};

// Define (ou remove, se a mensagem for vazia) o erro de um campo
function withFieldError(errors, name, message) {
  const next = { ...errors };
  if (message) next[name] = message;
  else delete next[name];
  return next;
}

export function useRegisterForm({ onSuccess }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    // O erro some assim que a pessoa volta a digitar
    setErrors((current) => withFieldError(current, name, ''));
  }

  // Valida ao sair do campo, mas só se algo foi preenchido (evita erro ao apenas passar por ele)
  function handleBlur(name) {
    if (values[name] === '') return;
    const message = validateField(name, values);
    setErrors((current) => withFieldError(current, name, message));
  }

  function getFieldProps(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event) => handleChange(name, event.target.value),
      onBlur: () => handleBlur(name),
    };
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError('');

    try {
      await registerUser(values);
      onSuccess?.();
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Avança uma etapa; na última, envia o cadastro
  async function next() {
    const stepErrors = validateStep(step, values);
    setErrors(stepErrors);

    if (Object.keys(stepErrors).length > 0) return;

    if (step < LAST_STEP) {
      setStep(step + 1);
      return;
    }

    await submit();
  }

  // Retorna false quando já está na primeira etapa (quem chamou decide para onde ir)
  function back() {
    if (step === 0) return false;
    setErrors({});
    setSubmitError('');
    setStep(step - 1);
    return true;
  }

  return { step, submitting, submitError, getFieldProps, next, back };
}
