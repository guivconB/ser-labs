import * as relatorioService from '../services/relatorioServices.js';

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export async function getOcupacao(req, res) {
  const { error, filtros } = req?.user?.timezone
    ? relatorioService.parseFiltrosRelatorio(req.query, null, req.user.timezone)
    : relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const payload = unidadeId !== undefined ? { ...filtros, unidade_id: unidadeId } : filtros;
  const relatorio = await relatorioService.getRelatorioOcupacao(payload);
  return res.status(200).json(relatorio);
}

export async function getMetricas(req, res) {
  const { error, filtros } = req?.user?.timezone
    ? relatorioService.parseFiltrosRelatorio(req.query, null, req.user.timezone)
    : relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const payload = unidadeId !== undefined ? { ...filtros, unidade_id: unidadeId } : filtros;
  const metricas = await relatorioService.getMetricas(payload);
  return res.status(200).json(metricas);
}

export async function exportarRelatorio(req, res) {
  const { error, filtros } = req?.user?.timezone
    ? relatorioService.parseFiltrosRelatorio(req.query, null, req.user.timezone)
    : relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const payload = unidadeId !== undefined ? { ...filtros, unidade_id: unidadeId } : filtros;
  const csv = await relatorioService.gerarCsvRelatorio(payload);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${relatorioService.nomeArquivoCsv(filtros.mes_ano, filtros.meses)}"`,
  );

  return res.status(200).send(csv);
}
