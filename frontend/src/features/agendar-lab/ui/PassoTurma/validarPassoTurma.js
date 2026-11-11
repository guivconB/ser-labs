export function validarPassoTurma(rascunho) {
  if (!rascunho?.turma) {
    return { turma: 'Escolha a turma da aula' };
  }
  return {};
}
