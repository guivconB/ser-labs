const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RULES = {
  email: ({ email }) => {
    if (!email.trim()) return 'Informe seu e-mail.';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Informe um e-mail válido.';
    return '';
  },
  senha: ({ senha }) => (senha ? '' : 'Informe sua senha.'),
};

export function validateField(name, values) {
  return RULES[name](values);
}

// Retorna só os campos com erro: { campo: 'mensagem' }
export function validateLogin(values) {
  const errors = {};

  for (const name of Object.keys(RULES)) {
    const message = validateField(name, values);
    if (message) errors[name] = message;
  }

  return errors;
}
