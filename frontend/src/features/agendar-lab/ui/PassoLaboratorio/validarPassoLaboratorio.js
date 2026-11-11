export function validarPassoLaboratorio(rascunho) {
  const erros = {};
  if (!rascunho?.laboratorio) {
    erros.laboratorio = 'Escolha o laboratório';
    return erros;
  }

  const isSaude =
    rascunho?.area?.codigo === 'SAUDE' || rascunho?.laboratorio?.area_codigo === 'SAUDE';

  const arquivoPap =
    rascunho?.pap && typeof rascunho.pap === 'object' && 'arquivo' in rascunho.pap
      ? rascunho.pap.arquivo
      : rascunho?.pap;

  if (isSaude && !arquivoPap) {
    erros.pap = 'O anexo da PAP é obrigatório para laboratórios de Saúde';
  }

  return erros;
}
