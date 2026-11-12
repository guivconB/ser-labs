export default function senhaAlterada({ nome }) {
  return {
    assunto: 'Sua senha do SERLabs foi alterada',
    titulo: 'Senha alterada',
    paragrafos: [
      `Olá, ${nome}!`,
      'A senha da sua conta no SERLabs acabou de ser alterada. A partir de agora, use a nova senha para entrar.',
    ],
    notas: ['Se não foi você quem alterou, procure a Coordenação do seu laboratório.'],
  };
}
