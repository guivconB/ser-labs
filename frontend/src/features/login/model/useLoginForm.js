import { useState } from 'react';
import { loginUser } from '../api/loginUser.js';
import { validateField, validateLogin } from './validation.js';

const INITIAL_VALUES = { email: '', senha: '' };

// Define (ou remove, se a mensagem for vazia) o erro de um campo
function withFieldError(errors, name, message) {
  const next = { ...errors };
  if (message) next[name] = message;
  else delete next[name];
  return next;
}

export function useLoginForm({ onSuccess }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    // O erro some assim que a pessoa volta a digitar
    setErrors((current) => withFieldError(current, name, ''));
  }

  // Valida ao sair do campo, mas só se algo foi preenchido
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
    const formErrors = validateLogin(values);
    setErrors(formErrors);
    setSubmitError('');

    if (Object.keys(formErrors).length > 0) return;

    setSubmitting(true);

    try {
      const { token, user } = await loginUser(values);
      // Quem usa o formulário decide o que fazer: a LoginPage inicia a sessão (signIn, que
      // grava via saveSession de shared/lib) e navega para o painel do perfil
      await onSuccess?.({ token, user });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return { submitting, submitError, getFieldProps, submit };
}
