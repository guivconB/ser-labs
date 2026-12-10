import * as relatorioService from '../services/relatorioServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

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

  await recordAuditLog({
    req,
    unidadeId,
    acao: 'EXPORT_RELATORIO_CSV',
    entidade: 'relatorios',
    detalhes: {
      formato: 'CSV',
      mes_ano: filtros.mes_ano,
      meses: filtros.meses,
      area_codigo: filtros.area_codigo ?? 'TODAS',
    },
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${relatorioService.nomeArquivoCsv(filtros.mes_ano, filtros.meses)}"`,
  );

  return res.status(200).send(csv);
}

export async function getCompleto(req, res) {
  const { error, filtros } = req?.user?.timezone
    ? relatorioService.parseFiltrosRelatorio(req.query, null, req.user.timezone)
    : relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const payload = unidadeId !== undefined ? { ...filtros, unidade_id: unidadeId } : filtros;
  const completo = await relatorioService.getRelatorioCompleto(payload);
  return res.status(200).json(completo);
}

export async function exportarRelatorioPdf(req, res) {
  const { error, filtros } = req?.user?.timezone
    ? relatorioService.parseFiltrosRelatorio(req.query, null, req.user.timezone)
    : relatorioService.parseFiltrosRelatorio(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const payload = {
    ...filtros,
    ...(unidadeId !== undefined ? { unidade_id: unidadeId } : {}),
    ...(req?.user?.timezone ? { timezone: req.user.timezone } : {}),
  };
  const pdfBuffer = await relatorioService.gerarPdfRelatorio(payload);

  await recordAuditLog({
    req,
    unidadeId,
    acao: 'EXPORT_RELATORIO_PDF',
    entidade: 'relatorios',
    detalhes: {
      formato: 'PDF',
      mes_ano: filtros.mes_ano,
      meses: filtros.meses,
      area_codigo: filtros.area_codigo ?? 'TODAS',
    },
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="relatorio-bi-${filtros.mes_ano}.pdf"`,
  );

  return res.status(200).send(pdfBuffer);
}
