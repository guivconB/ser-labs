// Mesmos limites do backend (PUT /api/users/me/password)
export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

// No primeiro acesso a senha atual é a temporária; na página "Minha conta", é a senha de sempre.
export const SENHA_ATUAL_TERMO = Object.freeze({
  PRIMEIRO_ACESSO: 'temporária',
  CONTA: 'atual',
});

function criarRegras(termo) {
  return {
    senhaAtual: ({ senhaAtual }) =>
      senhaAtual ? '' : `Informe a senha ${termo}${termo === 'temporária' ? ' recebida' : ''}.`,
    senhaNova: ({ senhaNova, senhaAtual }) => {
      if (!senhaNova) return 'Informe a nova senha.';
      if (senhaNova.length < SENHA_MIN) {
        return `A nova senha deve ter ao menos ${SENHA_MIN} caracteres.`;
      }
      if (senhaNova.length > SENHA_MAX) {
        return `A nova senha deve ter no máximo ${SENHA_MAX} caracteres.`;
      }
      if (senhaNova === senhaAtual) return `A nova senha deve ser diferente da senha ${termo}.`;
      return '';
    },
    confirmarSenha: ({ senhaNova, confirmarSenha }) => {
      if (!confirmarSenha) return 'Confirme a nova senha.';
      return confirmarSenha === senhaNova ? '' : 'As senhas não coincidem.';
    },
  };
}

// Retorna só os campos com erro: { campo: 'mensagem' }
export function validateChangePassword(values, termo = SENHA_ATUAL_TERMO.PRIMEIRO_ACESSO) {
  const regras = criarRegras(termo);
  const errors = {};

  for (const name of Object.keys(regras)) {
    const message = regras[name](values);
    if (message) errors[name] = message;
  }

  return errors;
}

// Leva um erro 400 do backend até o campo certo. O backend responde:
// "Senha atual incorreta" (senha atual), "A nova senha deve ser diferente da senha atual" e
// "A nova senha deve ter entre 8 e 72 caracteres" (nova senha). Qualquer outra mensagem
// (ou erro de rede, 403, 500) fica como aviso geral do formulário.
export function mapearErroDoBackend(error) {
  const message = error?.message || 'Não foi possível alterar a senha. Tente novamente.';
  if (error?.status && error.status !== 400) return { message };

  if (/senha atual incorreta/i.test(message)) return { field: 'senhaAtual', message };
  if (/nova senha/i.test(message)) return { field: 'senhaNova', message };
  return { message };
}
