import PDFDocument from 'pdfkit';
import { calcularJanelaPeriodo, fromFormatInTimezone, nowInTimezone } from '../config/timezone.js';
import * as relatorioModel from '../models/relatorioModel.js';

export const CAPACIDADE_HORAS_MES_POR_LAB = 160;

const AREAS_VALIDAS = ['SAUDE', 'TI'];
export const PERIODOS_VALIDOS = [1, 3, 6];
const CSV_HEADER =
  'Codigo;Data;HoraInicio;HoraFim;Laboratorio;Area;Docente;Curso;Disciplina;QtdAlunos;Status;CriadoEm;Decisao;Justificativa';

export function parseFiltrosRelatorio(query = {}, now = null, timezone = null) {
  const rawArea = query.area_codigo ?? query.area;
  let area_codigo = null;

  if (rawArea !== undefined && rawArea !== null) {
    const normalizada = String(rawArea).trim().toUpperCase();
    if (normalizada !== '' && normalizada !== 'TODAS') {
      if (!AREAS_VALIDAS.includes(normalizada)) {
        return { error: 'area_codigo deve ser SAUDE ou TI' };
      }
      area_codigo = normalizada;
    }
  }

  const rawMesAno = query.mes_ano !== undefined ? String(query.mes_ano).trim() : '';
  let mes_ano;

  if (!rawMesAno) {
    mes_ano = nowInTimezone(timezone, now).toFormat('yyyy-MM');
  } else {
    const mesValido =
      /^\d{4}-\d{2}$/.test(rawMesAno) &&
      fromFormatInTimezone(rawMesAno, 'yyyy-MM', timezone).isValid;

    if (!mesValido) {
      return { error: 'mes_ano deve estar no formato AAAA-MM' };
    }
    mes_ano = rawMesAno;
  }

  const rawPeriodo = query.periodo_meses ?? query.periodo;
  let meses = 1;
  if (rawPeriodo !== undefined && rawPeriodo !== null && String(rawPeriodo).trim() !== '') {
    meses = Number(String(rawPeriodo).trim());
    if (!PERIODOS_VALIDOS.includes(meses)) {
      return { error: 'periodo_meses deve ser 1, 3 ou 6' };
    }
  }

  return { filtros: { area_codigo, mes_ano, meses } };
}

// Primeiro e último mês (AAAA-MM) da janela que termina em mes_ano
export function descreverPeriodo(mes_ano, meses = 1) {
  const { inicio, fim, meses: total } = calcularJanelaPeriodo(mes_ano, meses);
  return { inicio, fim, meses: total };
}

export function nomeArquivoCsv(mes_ano, meses = 1) {
  if (meses <= 1) return `relatorio-reservas-${mes_ano}.csv`;
  const { inicio, fim } = descreverPeriodo(mes_ano, meses);
  return `relatorio-reservas-${inicio}-a-${fim}.csv`;
}

// A capacidade cresce com a janela: 160 h por laboratório em cada mês do período
function calcularPercentualOcupacao(horasReservadas, totalLaboratorios, meses = 1) {
  const capacidade = Number(totalLaboratorios) * CAPACIDADE_HORAS_MES_POR_LAB * meses;
  if (capacidade <= 0) return 0;
  return Math.min(100, Math.round((Number(horasReservadas) / capacidade) * 100));
}

export async function getRelatorioOcupacao({ area_codigo = null, mes_ano, meses = 1, unidade_id }) {
  const unitOpt = unidade_id !== undefined ? { unidade_id } : {};
  const [horasPorArea, docentesRows, horariosRows] = await Promise.all([
    relatorioModel.getHorasPorArea({ mes_ano, meses, ...unitOpt }),
    relatorioModel.getDocentesTop({ mes_ano, meses, area_codigo, ...unitOpt }),
    relatorioModel.getHorariosPico({ mes_ano, meses, area_codigo, ...unitOpt }),
  ]);

  const dadosSaude = horasPorArea.find((item) => item.area_codigo === 'SAUDE') ?? {
    total_laboratorios: 0,
    horas_reservadas: 0,
  };
  const dadosTi = horasPorArea.find((item) => item.area_codigo === 'TI') ?? {
    total_laboratorios: 0,
    horas_reservadas: 0,
  };

  const horasSaude = Number(dadosSaude.horas_reservadas) || 0;
  const horasTi = Number(dadosTi.horas_reservadas) || 0;
  const labsSaude = Number(dadosSaude.total_laboratorios) || 0;
  const labsTi = Number(dadosTi.total_laboratorios) || 0;

  const saude = calcularPercentualOcupacao(horasSaude, labsSaude, meses);
  const tecnologia = calcularPercentualOcupacao(horasTi, labsTi, meses);

  let percentual;
  let horasReservadas;

  if (area_codigo === 'SAUDE') {
    percentual = saude;
    horasReservadas = Math.round(horasSaude);
  } else if (area_codigo === 'TI') {
    percentual = tecnologia;
    horasReservadas = Math.round(horasTi);
  } else {
    percentual = calcularPercentualOcupacao(horasSaude + horasTi, labsSaude + labsTi, meses);
    horasReservadas = Math.round(horasSaude + horasTi);
  }

  return {
    periodo: descreverPeriodo(mes_ano, meses),
    ocupacaoGeral: {
      percentual,
      saude,
      tecnologia,
    },
    horasReservadas,
    docentesTop: docentesRows.map((item) => ({
      nome: item.nome,
      horas: Math.round(Number(item.horas) || 0),
    })),
    horariosPico: horariosRows.map((item) => ({
      horario: item.horario,
      solicitacoes: Number(item.solicitacoes) || 0,
    })),
  };
}

export async function getMetricas({ area_codigo = null, mes_ano, meses = 1, unidade_id }) {
  const unitOpt = unidade_id !== undefined ? { unidade_id } : {};
  const [statusRows, tempoMedio] = await Promise.all([
    relatorioModel.getContagemPorStatus({ mes_ano, meses, area_codigo, ...unitOpt }),
    relatorioModel.getTempoMedioAprovacao({ mes_ano, meses, area_codigo, ...unitOpt }),
  ]);

  const porStatus = {
    APROVADA: 0,
    PENDENTE: 0,
    REJEITADA: 0,
    CANCELADA: 0,
  };

  for (const row of statusRows) {
    if (Object.hasOwn(porStatus, row.status)) {
      porStatus[row.status] = Number(row.total) || 0;
    }
  }

  const total = porStatus.APROVADA + porStatus.PENDENTE + porStatus.REJEITADA + porStatus.CANCELADA;

  const taxaAprovacao = total > 0 ? Math.round((porStatus.APROVADA / total) * 100) : 0;
  const taxaRejeicao = total > 0 ? Math.round((porStatus.REJEITADA / total) * 100) : 0;
  const tempoMedioAprovacaoHoras =
    tempoMedio !== null && tempoMedio !== undefined ? Number(Number(tempoMedio).toFixed(1)) : 0;

  return {
    porStatus,
    taxaAprovacao,
    taxaRejeicao,
    tempoMedioAprovacaoHoras,
  };
}

const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

export function formatCsvField(value) {
  if (value === null || value === undefined) return '';
  let texto = String(value);
  if (typeof value === 'string' && INICIO_DE_FORMULA.test(texto)) {
    texto = `'${texto}`;
  }
  if (/[;"\r\n]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

export async function gerarCsvRelatorio({ area_codigo = null, mes_ano, meses = 1, unidade_id }) {
  const unitOpt = unidade_id !== undefined ? { unidade_id } : {};
  const rows = await relatorioModel.getDadosExportacao({
    mes_ano,
    meses,
    area_codigo,
    ...unitOpt,
  });

  const linhas = rows.map((row) =>
    [
      row.codigo,
      row.data,
      row.hora_inicio,
      row.hora_fim,
      row.laboratorio,
      row.area,
      row.docente,
      row.curso,
      row.disciplina,
      row.qtd_alunos,
      row.status,
      row.criado_em,
      row.decisao,
      row.justificativa,
    ]
      .map(formatCsvField)
      .join(';'),
  );

  return `\uFEFF${[CSV_HEADER, ...linhas].join('\n')}`;
}

export async function getRelatorioCompleto({ area_codigo = null, mes_ano, meses = 1, unidade_id }) {
  const unitOpt = unidade_id !== undefined ? { unidade_id } : {};
  const [ocupacao, metricas, labsRows, usoRow, feedbackRow, infraRow, cursosRows] =
    await Promise.all([
      getRelatorioOcupacao({ area_codigo, mes_ano, meses, ...unitOpt }),
      getMetricas({ area_codigo, mes_ano, meses, ...unitOpt }),
      relatorioModel.getOcupacaoPorLaboratorio({ mes_ano, meses, area_codigo, ...unitOpt }),
      relatorioModel.getUsoAulas({ mes_ano, meses, area_codigo, ...unitOpt }),
      relatorioModel.getFeedbackResumo({ mes_ano, meses, area_codigo, ...unitOpt }),
      relatorioModel.getResumoInfraestrutura({ area_codigo, ...unitOpt }),
      relatorioModel.getTopCursos({ mes_ano, meses, area_codigo, ...unitOpt }),
    ]);

  const blocosAprovados = Number(usoRow?.blocos_aprovados) || 0;
  const aulasIniciadas = Number(usoRow?.aulas_iniciadas) || 0;
  const aulasFinalizadas = Number(usoRow?.aulas_finalizadas) || 0;
  const taxaComparecimento =
    blocosAprovados > 0 ? Math.round((aulasIniciadas / blocosAprovados) * 100) : 0;
  const duracaoMediaMin =
    usoRow?.duracao_media_min !== null && usoRow?.duracao_media_min !== undefined
      ? Math.round(Number(usoRow.duracao_media_min))
      : 0;

  const totalAvaliacoes = Number(feedbackRow?.total_avaliacoes) || 0;
  const notaMedia =
    feedbackRow?.nota_media !== null && feedbackRow?.nota_media !== undefined
      ? Number(Number(feedbackRow.nota_media).toFixed(1))
      : 0;

  return {
    ocupacao,
    metricas,
    ocupacaoPorLaboratorio: (labsRows ?? []).map((lab) => {
      const horasReservadas = Math.round(Number(lab.horas_reservadas) || 0);
      return {
        id: lab.id,
        nome: lab.nome,
        area_codigo: lab.area_codigo,
        capacidade: Number(lab.capacidade) || 0,
        horasReservadas,
        percentualOcupacao: calcularPercentualOcupacao(horasReservadas, meses),
        totalReservas: Number(lab.total_reservas) || 0,
        totalAlunos: Number(lab.total_alunos) || 0,
      };
    }),
    usoAulas: {
      blocosAprovados,
      aulasIniciadas,
      aulasFinalizadas,
      taxaComparecimento,
      duracaoMediaMin,
    },
    feedbacks: {
      totalAvaliacoes,
      notaMedia,
    },
    infraestrutura: {
      equipamentosOperacionais: Number(infraRow?.operacionais) || 0,
      equipamentosManutencao: Number(infraRow?.em_manutencao) || 0,
      ocorrenciasAbertas: Number(infraRow?.abertas) || 0,
      ocorrenciasResolvidas: Number(infraRow?.resolvidas) || 0,
    },
    cursosTop: (cursosRows ?? []).map((item) => ({
      curso: item.curso,
      solicitacoes: Number(item.solicitacoes) || 0,
      horas: Math.round(Number(item.horas) || 0),
      alunos: Number(item.alunos) || 0,
    })),
  };
}

function escreverSecaoPdf(doc, titulo) {
  doc.moveDown(0.8);
  if (doc.y > 720) doc.addPage();
  doc.fontSize(12).fillColor('#1e3a8a').text(titulo, { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#111827');
}

export async function gerarPdfRelatorio({
  area_codigo = null,
  mes_ano,
  meses = 1,
  unidade_id,
  timezone = null,
}) {
  const unitOpt = unidade_id !== undefined ? { unidade_id } : {};
  const [completo, reservas] = await Promise.all([
    getRelatorioCompleto({ area_codigo, mes_ano, meses, ...unitOpt }),
    relatorioModel.getDadosExportacao({ mes_ano, meses, area_codigo, ...unitOpt }),
  ]);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const areaLabel = area_codigo === 'SAUDE' ? 'Saude' : area_codigo === 'TI' ? 'TI' : 'Todas';
    const emitidoEm = nowInTimezone(timezone).toFormat('dd/MM/yyyy HH:mm');
    const periodoInfo = descreverPeriodo(mes_ano, meses);
    const periodoTexto =
      periodoInfo.meses > 1 ? `${periodoInfo.inicio} a ${periodoInfo.fim}` : mes_ano;

    doc.fontSize(16).fillColor('#1e3a8a').text('SERLabs - Relatorio Gerencial de BI');
    doc
      .fontSize(10)
      .fillColor('#4b5563')
      .text(`Periodo: ${periodoTexto}  |  Area: ${areaLabel}  |  Emitido em: ${emitidoEm}`);

    const { ocupacao, metricas, usoAulas, feedbacks, infraestrutura } = completo;

    escreverSecaoPdf(doc, '1. Indicadores Gerais e Fluxo de Aprovacao');
    doc.text(
      `Ocupacao geral: ${ocupacao.ocupacaoGeral.percentual}% (Saude: ${ocupacao.ocupacaoGeral.saude}% | TI: ${ocupacao.ocupacaoGeral.tecnologia}%)`,
    );
    doc.text(`Horas reservadas (aprovadas): ${ocupacao.horasReservadas}h`);
    doc.text(
      `Taxa de aprovacao: ${metricas.taxaAprovacao}%  |  Taxa de rejeicao: ${metricas.taxaRejeicao}%  |  Tempo medio de aprovacao: ${metricas.tempoMedioAprovacaoHoras}h`,
    );
    doc.text(
      `Status das solicitacoes - Aprovadas: ${metricas.porStatus.APROVADA} | Pendentes: ${metricas.porStatus.PENDENTE} | Rejeitadas: ${metricas.porStatus.REJEITADA} | Canceladas: ${metricas.porStatus.CANCELADA}`,
    );

    escreverSecaoPdf(doc, '2. Execucao de Aulas, Qualidade e Infraestrutura');
    doc.text(
      `Aulas: ${usoAulas.aulasIniciadas} iniciadas e ${usoAulas.aulasFinalizadas} finalizadas de ${usoAulas.blocosAprovados} blocos aprovados (Comparecimento: ${usoAulas.taxaComparecimento}% | Duracao media: ${usoAulas.duracaoMediaMin} min)`,
    );
    doc.text(
      `Feedbacks: nota media ${feedbacks.notaMedia}/5 (${feedbacks.totalAvaliacoes} avaliacoes)`,
    );
    doc.text(
      `Equipamentos: ${infraestrutura.equipamentosOperacionais} operacionais | ${infraestrutura.equipamentosManutencao} em manutencao`,
    );
    doc.text(
      `Ocorrencias: ${infraestrutura.ocorrenciasAbertas} abertas/em analise | ${infraestrutura.ocorrenciasResolvidas} resolvidas`,
    );

    escreverSecaoPdf(doc, '3. Ocupacao por Laboratorio');
    if (completo.ocupacaoPorLaboratorio.length === 0) {
      doc.text('Nenhum laboratorio ativo encontrado.');
    } else {
      for (const lab of completo.ocupacaoPorLaboratorio) {
        if (doc.y > 760) doc.addPage();
        doc.text(
          `- ${lab.nome} (${lab.area_codigo}): ${lab.horasReservadas}h (${lab.percentualOcupacao}%) | ${lab.totalReservas} reservas | ${lab.totalAlunos} alunos`,
        );
      }
    }

    escreverSecaoPdf(doc, '4. Rankings (Top 5)');
    doc.text('Docentes que mais reservam:');
    for (const d of ocupacao.docentesTop) {
      doc.text(`  - ${d.nome}: ${d.horas}h`);
    }
    doc.moveDown(0.3);
    doc.text('Horarios de pico:');
    for (const h of ocupacao.horariosPico) {
      doc.text(`  - ${h.horario}: ${h.solicitacoes} solicitacoes`);
    }
    doc.moveDown(0.3);
    doc.text('Cursos com maior demanda:');
    for (const c of completo.cursosTop) {
      doc.text(`  - ${c.curso}: ${c.horas}h (${c.solicitacoes} reservas, ${c.alunos} alunos)`);
    }

    escreverSecaoPdf(doc, `5. Detalhamento de Reservas (${reservas.length} registros)`);
    if (reservas.length === 0) {
      doc.text('Nenhuma reserva registrada para o periodo.');
    } else {
      for (const r of reservas.slice(0, 100)) {
        if (doc.y > 760) doc.addPage();
        doc.text(
          `${r.data} ${r.hora_inicio}-${r.hora_fim} | ${r.laboratorio} (${r.area}) | ${r.docente} | ${r.disciplina || r.curso || '-'} | ${r.status}`,
        );
      }
      if (reservas.length > 100) {
        doc.text(
          `... e mais ${reservas.length - 100} registros (use Exportar CSV para a lista completa).`,
        );
      }
    }

    doc.end();
  });
}
