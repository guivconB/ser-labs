export default function redefinirSenha({ nome, link, validadeMin }) {
  return {
    assunto: 'Redefinição de senha do SERLabs',
    titulo: 'Redefinir senha',
    paragrafos: [
      `Olá, ${nome}!`,
      'Recebemos um pedido para redefinir a senha da sua conta no SERLabs. Use o botão abaixo para criar uma nova senha.',
    ],
    acao: { rotulo: 'Criar nova senha', url: link },
    notas: [
      `O link vale por ${validadeMin} minutos e só pode ser usado uma vez.`,
      'Se não foi você quem pediu, ignore este email: sua senha continua a mesma.',
    ],
  };
}
