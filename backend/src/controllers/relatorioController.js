import * as relatorioService from '../services/relatorioServices.js';

export async function getOcupacao(req, res) {
  const { error, filtros } = relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const relatorio = await relatorioService.getRelatorioOcupacao(filtros);
  return res.status(200).json(relatorio);
}

export async function getMetricas(req, res) {
  const { error, filtros } = relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const metricas = await relatorioService.getMetricas(filtros);
  return res.status(200).json(metricas);
}

export async function exportarRelatorio(req, res) {
  const { error, filtros } = relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const csv = await relatorioService.gerarCsvRelatorio(filtros);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="relatorio-reservas-${filtros.mes_ano}.csv"`,
  );

  return res.status(200).send(csv);
}

export async function getCompleto(req, res) {
  const { error, filtros } = relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const completo = await relatorioService.getRelatorioCompleto(filtros);
  return res.status(200).json(completo);
}

export async function exportarRelatorioPdf(req, res) {
  const { error, filtros } = relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const pdfBuffer = await relatorioService.gerarPdfRelatorio(filtros);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="relatorio-bi-${filtros.mes_ano}.pdf"`,
  );

  return res.status(200).send(pdfBuffer);
}
