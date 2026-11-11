// Mesmos limites do backend (PUT /api/users/me/password)
export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

const RULES = {
  senhaAtual: ({ senhaAtual }) => (senhaAtual ? '' : 'Informe a senha temporária recebida.'),
  senhaNova: ({ senhaNova, senhaAtual }) => {
    if (!senhaNova) return 'Informe a nova senha.';
    if (senhaNova.length < SENHA_MIN) {
      return `A nova senha deve ter ao menos ${SENHA_MIN} caracteres.`;
    }
    if (senhaNova.length > SENHA_MAX) {
      return `A nova senha deve ter no máximo ${SENHA_MAX} caracteres.`;
    }
    if (senhaNova === senhaAtual) return 'A nova senha deve ser diferente da senha temporária.';
    return '';
  },
  confirmarSenha: ({ senhaNova, confirmarSenha }) => {
    if (!confirmarSenha) return 'Confirme a nova senha.';
    return confirmarSenha === senhaNova ? '' : 'As senhas não coincidem.';
  },
};

// Retorna só os campos com erro: { campo: 'mensagem' }
export function validateChangePassword(values) {
  const errors = {};

  for (const name of Object.keys(RULES)) {
    const message = RULES[name](values);
    if (message) errors[name] = message;
  }

  return errors;
}
