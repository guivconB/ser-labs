import { DateTime } from 'luxon';
import * as relatorioModel from '../models/relatorioModel.js';

export const CAPACIDADE_HORAS_MES_POR_LAB = 160;

const AREAS_VALIDAS = ['SAUDE', 'TI'];
const CSV_HEADER =
  'Codigo;Data;HoraInicio;HoraFim;Laboratorio;Area;Docente;Curso;Disciplina;QtdAlunos;Status;CriadoEm;Decisao;Justificativa';

export function parseFiltrosRelatorio(query = {}, now = null) {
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
    const referencia = now ?? DateTime.now();
    mes_ano = referencia.setZone('America/Maceio').toFormat('yyyy-MM');
  } else {
    const mesValido =
      /^\d{4}-\d{2}$/.test(rawMesAno) &&
      DateTime.fromFormat(rawMesAno, 'yyyy-MM', { zone: 'America/Maceio' }).isValid;

    if (!mesValido) {
      return { error: 'mes_ano deve estar no formato AAAA-MM' };
    }
    mes_ano = rawMesAno;
  }

  return { filtros: { area_codigo, mes_ano } };
}

function calcularPercentualOcupacao(horasReservadas, totalLaboratorios) {
  const capacidade = Number(totalLaboratorios) * CAPACIDADE_HORAS_MES_POR_LAB;
  if (capacidade <= 0) return 0;
  return Math.min(100, Math.round((Number(horasReservadas) / capacidade) * 100));
}

export async function getRelatorioOcupacao({ area_codigo = null, mes_ano }) {
  const [horasPorArea, docentesRows, horariosRows] = await Promise.all([
    relatorioModel.getHorasPorArea({ mes_ano }),
    relatorioModel.getDocentesTop({ mes_ano, area_codigo }),
    relatorioModel.getHorariosPico({ mes_ano, area_codigo }),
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

  const saude = calcularPercentualOcupacao(horasSaude, labsSaude);
  const tecnologia = calcularPercentualOcupacao(horasTi, labsTi);

  let percentual;
  let horasReservadas;

  if (area_codigo === 'SAUDE') {
    percentual = saude;
    horasReservadas = Math.round(horasSaude);
  } else if (area_codigo === 'TI') {
    percentual = tecnologia;
    horasReservadas = Math.round(horasTi);
  } else {
    percentual = calcularPercentualOcupacao(horasSaude + horasTi, labsSaude + labsTi);
    horasReservadas = Math.round(horasSaude + horasTi);
  }

  return {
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

export async function getMetricas({ area_codigo = null, mes_ano }) {
  const [statusRows, tempoMedio] = await Promise.all([
    relatorioModel.getContagemPorStatus({ mes_ano, area_codigo }),
    relatorioModel.getTempoMedioAprovacao({ mes_ano, area_codigo }),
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

// Texto que começa com = + - @ (ou tab/CR) vira fórmula quando o CSV é aberto no Excel ou no
// LibreOffice. Curso, disciplina e justificativa são digitados por usuários, então o campo
// ganha um apóstrofo na frente e é mostrado como texto.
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

export async function gerarCsvRelatorio({ area_codigo = null, mes_ano }) {
  const rows = await relatorioModel.getDadosExportacao({ mes_ano, area_codigo });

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
