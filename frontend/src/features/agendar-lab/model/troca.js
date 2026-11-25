export function inicioLocal(data, hora) {
  const [ano, mes, dia] = String(data).slice(0, 10).split('-').map(Number);
  const [h, m] = String(hora).split(':').map(Number);
  return new Date(ano, mes - 1, dia, h, m);
}

export function estaForaDaAntecedencia(data, hora, agora, antecedenciaHoras = 72) {
  if (!data || !hora || !agora) return false;
  const limite = agora.getTime() + antecedenciaHoras * 60 * 60 * 1000;
  return inicioLocal(data, hora).getTime() > limite;
}

// Meus blocos aprovados no mesmo laboratório que ainda podem ser trocados (fora das 72 h)
export function blocosParaOferecer(minhas, laboratorioId, agora, antecedenciaHoras = 72) {
  return (Array.isArray(minhas) ? minhas : [])
    .filter(
      (item) =>
        item.status === 'APROVADA' &&
        item.bloco_id != null &&
        Number(item.laboratorio_id ?? item.laboratorio?.id) === Number(laboratorioId) &&
        estaForaDaAntecedencia(item.data, item.hora_inicio, agora, antecedenciaHoras),
    )
    .map((item) => ({
      id: item.bloco_id,
      data: String(item.data).slice(0, 10),
      hora_inicio: String(item.hora_inicio).slice(0, 5),
      hora_fim: String(item.hora_fim).slice(0, 5),
      disciplina: item.disciplina,
    }));
}
