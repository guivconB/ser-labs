// Campos de cada etapa do cadastro, na ordem das telas.
export const STEP_FIELDS = [
  ['nome', 'cargo'],
  ['email', 'senha', 'confirmarSenha'],
  ['codigoInstituicao'],
];

export const LAST_STEP = STEP_FIELDS.length - 1;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

const RULES = {
  nome: ({ nome }) => {
    if (nome.trim().length < 3) return 'Informe seu nome completo.';
    return '';
  },
  cargo: ({ cargo }) => (cargo ? '' : 'Selecione seu cargo.'),
  email: ({ email }) => {
    if (!email.trim()) return 'Informe seu e-mail.';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Informe um e-mail válido.';
    return '';
  },
  senha: ({ senha }) => {
    if (!senha) return 'Crie uma senha.';
    if (senha.length < MIN_PASSWORD_LENGTH) {
      return `A senha precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    }
    return '';
  },
  confirmarSenha: ({ senha, confirmarSenha }) => {
    if (!confirmarSenha) return 'Confirme sua senha.';
    if (confirmarSenha !== senha) return 'As senhas não coincidem.';
    return '';
  },
  codigoInstituicao: ({ codigoInstituicao }) =>
    codigoInstituicao.trim() ? '' : 'Informe o código da instituição.',
};

export function validateField(name, values) {
  return RULES[name](values);
}

// Retorna só os campos com erro: { campo: 'mensagem' }
export function validateStep(step, values) {
  const errors = {};

  for (const name of STEP_FIELDS[step]) {
    const message = validateField(name, values);
    if (message) errors[name] = message;
  }

  return errors;
}
