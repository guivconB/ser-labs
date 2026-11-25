import { fromFormatInTimezone, nowInTimezone } from '../config/timezone.js';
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
  const [ano, mes] = mes_ano.split('-').map(Number);
  const indiceInicio = ano * 12 + (mes - 1) - (meses - 1);
  const inicio = `${Math.floor(indiceInicio / 12)}-${String((indiceInicio % 12) + 1).padStart(2, '0')}`;
  return { inicio, fim: mes_ano, meses };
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
