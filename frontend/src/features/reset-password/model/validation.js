// Mesmos limites do backend (POST /api/users/redefinir-senha)
export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  if (!email.trim()) return 'Informe seu e-mail.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Informe um e-mail válido.';
  return '';
}

const REGRAS = {
  senhaNova: ({ senhaNova }) => {
    if (!senhaNova) return 'Informe a nova senha.';
    if (senhaNova.length < SENHA_MIN) {
      return `A nova senha deve ter ao menos ${SENHA_MIN} caracteres.`;
    }
    if (senhaNova.length > SENHA_MAX) {
      return `A nova senha deve ter no máximo ${SENHA_MAX} caracteres.`;
    }
    return '';
  },
  confirmarSenha: ({ senhaNova, confirmarSenha }) => {
    if (!confirmarSenha) return 'Confirme a nova senha.';
    return confirmarSenha === senhaNova ? '' : 'As senhas não coincidem.';
  },
};

// Retorna só os campos com erro: { campo: 'mensagem' }
export function validateNewPassword(values) {
  const errors = {};

  for (const name of Object.keys(REGRAS)) {
    const message = REGRAS[name](values);
    if (message) errors[name] = message;
  }

  return errors;
}

// Separa as respostas 400 do backend:
//   "Link de redefinição inválido ou expirado" -> o link não serve mais (pedir outro);
//   "A nova senha deve ter entre 8 e 72 caracteres" -> erro do campo da senha.
// Qualquer outra coisa (rede, 500) vira aviso geral do formulário.
export function mapearErroDoBackend(error) {
  const message = error?.message || 'Não foi possível redefinir a senha. Tente novamente.';
  if (error?.status !== 400) return { message };

  if (/link/i.test(message)) return { linkInvalido: true, message };
  if (/nova senha/i.test(message)) return { field: 'senhaNova', message };
  return { message };
}
