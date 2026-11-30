export function validarPassoLaboratorio(rascunho) {
  const erros = {};
  if (!rascunho?.laboratorio) {
    erros.laboratorio = 'Escolha o laboratório';
    return erros;
  }

  return erros;
}
