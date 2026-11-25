import { nowInTimezone } from '../config/timezone.js';
import * as laboratorioModel from '../models/laboratorioModel.js';
import * as storageService from './storageService.js';

// Limites das colunas em laboratorios (schema.sql)
const MAX_AREA_ID = 255; // TINYINT UNSIGNED: acima disso o MySQL dá erro de faixa (500)
const MAX_NOME = 100;
const MAX_LOCALIZACAO = 120;
const MAX_CAPACIDADE = 65535; // SMALLINT UNSIGNED
// descricao é TEXT (até 65.535 bytes); o limite fica bem abaixo para um texto longo
// virar 400 aqui, e não ER_DATA_TOO_LONG (500) no banco.
const MAX_DESCRICAO = 2000;

export function isValidId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function textoOpcional(valor) {
  if (valor == null) return null;
  const texto = String(valor).trim();
  return texto === '' ? null : texto;
}

// Valida o corpo de criação/edição. Devolve { error } ou { data } com os campos já normalizados.
// Na edição (exigeArea: false) o area_id pode faltar, porque a área não muda; mas não pode vir
// como null, que não tem significado para um campo que não muda.
// O PUT é substituição completa: localizacao e descricao omitidos ou vazios viram null.
export function validateLaboratorio(body, { exigeArea = true } = {}) {
  const { area_id, nome, localizacao, capacidade, descricao } = body ?? {};

  const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';

  if (!exigeArea && area_id === null) {
    return { error: 'area_id não pode ser nulo; omita o campo para manter a área atual' };
  }

  if (!nomeLimpo || capacidade == null || (exigeArea && area_id == null)) {
    return {
      error: exigeArea
        ? 'nome, area_id e capacidade são obrigatórios'
        : 'nome e capacidade são obrigatórios',
    };
  }

  if (nomeLimpo.length > MAX_NOME) {
    return { error: `nome deve ter no máximo ${MAX_NOME} caracteres` };
  }

  if (area_id != null && (!isValidId(area_id) || area_id > MAX_AREA_ID)) {
    return { error: 'area_id inválido' };
  }

  if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > MAX_CAPACIDADE) {
    return { error: `capacidade deve ser um número inteiro entre 1 e ${MAX_CAPACIDADE}` };
  }

  const localizacaoLimpa = textoOpcional(localizacao);

  if (localizacaoLimpa && localizacaoLimpa.length > MAX_LOCALIZACAO) {
    return { error: `localizacao deve ter no máximo ${MAX_LOCALIZACAO} caracteres` };
  }

  const descricaoLimpa = textoOpcional(descricao);

  if (descricaoLimpa && descricaoLimpa.length > MAX_DESCRICAO) {
    return { error: `descricao deve ter no máximo ${MAX_DESCRICAO} caracteres` };
  }

  return {
    data: {
      area_id: area_id ?? undefined,
      nome: nomeLimpo,
      localizacao: localizacaoLimpa,
      capacidade,
      descricao: descricaoLimpa,
    },
  };
}

// A área define as regras de reserva (PAP, antecedência, fracionamento, blocos).
// Trocar a área mudaria as regras de reservas já feitas: para mudar, desativa e cria outro.
export function validateTrocaDeArea(existente, area_id) {
  if (area_id !== undefined && Number(existente.area_id) !== area_id) {
    return { error: 'A área de um laboratório não pode ser alterada' };
  }

  return {};
}

// Laboratórios inativos só interessam a quem administra (Técnico e Coordenação).
export function podeVerInativos(perfil) {
  return perfil === 'TECNICO' || perfil === 'COORDENACAO';
}

// Converte a query string da listagem (?area_id=1&ativo=false) em filtros do model.
// Sem `ativo`, lista só os ativos (é o que o docente vê para reservar); `ativo=todos` lista tudo.
export function parseFiltros({ area_id, ativo } = {}) {
  const filtros = {};

  if (area_id !== undefined) {
    const id = Number(area_id);
    if (!isValidId(id)) return { error: 'area_id inválido' };
    filtros.area_id = id;
  }

  if (ativo === undefined || ativo === 'true') {
    filtros.ativo = true;
  } else if (ativo === 'false') {
    filtros.ativo = false;
  } else if (ativo !== 'todos') {
    return { error: 'ativo deve ser true, false ou todos' };
  }

  return { filtros };
}

export async function createLaboratorio(data) {
  return await laboratorioModel.create(data);
}

export async function getLaboratorios(filtros) {
  return await laboratorioModel.findAll(filtros);
}

export async function getLaboratorioById(id, unidadeId = undefined) {
  return unidadeId !== undefined
    ? await laboratorioModel.findById(id, unidadeId)
    : await laboratorioModel.findById(id);
}

export async function getEquipamentosDoLaboratorio(id) {
  return await laboratorioModel.findEquipamentos(id);
}

export async function updateLaboratorio(id, data) {
  return await laboratorioModel.updateById(id, data);
}

function mimeToExtension(mimetype) {
  if (mimetype === 'image/png') return 'png';
  if (mimetype === 'image/webp') return 'webp';
  return 'jpg';
}

export async function uploadFotoLaboratorio(id, file) {
  const anterior = await laboratorioModel.findFoto(id);
  const ext = mimeToExtension(file.mimetype);
  const key = `laboratorios/${id}/foto-${Date.now()}.${ext}`;
  const stored = await storageService.uploadFile({
    key,
    buffer: file.buffer,
    contentType: file.mimetype,
  });

  const fotoUrl = `/api/laboratorios/${id}/foto?v=${Date.now()}`;
  let updated;
  try {
    updated = await laboratorioModel.saveFoto(id, {
      foto_url: fotoUrl,
      foto_blob: stored.buffer,
      foto_mime: file.mimetype,
      foto_storage_key: stored.key,
      foto_storage_provider: stored.provider,
    });
  } catch (error) {
    if (stored.key) {
      await storageService.deleteFile(stored.key).catch(() => {});
    }
    throw error;
  }

  if (anterior?.foto_storage_key && anterior.foto_storage_key !== stored.key) {
    await storageService.deleteFile(anterior.foto_storage_key).catch(() => {});
  }

  return updated;
}

export async function getFotoLaboratorio(id) {
  const foto = await laboratorioModel.findFoto(id);
  if (!foto) return null;
  if (foto.foto_blob) return foto;
  if (foto.foto_storage_key) {
    const buffer = await storageService.getFile(foto.foto_storage_key);
    if (!buffer) return null;
    return { ...foto, foto_blob: buffer };
  }
  return foto;
}

export async function removerFotoLaboratorio(id) {
  const foto = await laboratorioModel.findFoto(id);
  if (foto?.foto_storage_key) {
    await storageService.deleteFile(foto.foto_storage_key).catch(() => {});
  }
  return await laboratorioModel.removeFoto(id);
}

export async function deactivateLaboratorio(id, unidadeId = undefined) {
  return unidadeId !== undefined
    ? await laboratorioModel.deactivateById(id, unidadeId)
    : await laboratorioModel.deactivateById(id);
}

// Reativa e devolve o laboratório atualizado, ou null se ele não existe ou já está ativo.
export async function reactivateLaboratorio(id, unidadeId = undefined) {
  const reactivated =
    unidadeId !== undefined
      ? await laboratorioModel.reactivateById(id, unidadeId)
      : await laboratorioModel.reactivateById(id);
  if (!reactivated) return null;

  return unidadeId !== undefined
    ? await laboratorioModel.findById(id, unidadeId)
    : await laboratorioModel.findById(id);
}

export async function getDisponibilidade(id, filtros, unidadeId = undefined) {
  const laboratorio =
    unidadeId !== undefined
      ? await laboratorioModel.findById(id, unidadeId)
      : await laboratorioModel.findById(id);
  if (!laboratorio) return null;
  return await laboratorioModel.availability(id, filtros);
}

export const getRegrasDisponibilidade = (id) => laboratorioModel.availabilityRules(id);

const PERIODOS_DASHBOARD = ['DIA', 'SEMANA', 'MES'];

export function parsePeriodoDashboard(periodo) {
  if (periodo === undefined || periodo === null || String(periodo).trim() === '') {
    return { periodo: 'SEMANA' };
  }

  const normalizado = String(periodo).trim().toUpperCase();
  if (!PERIODOS_DASHBOARD.includes(normalizado)) {
    return { error: 'periodo deve ser DIA, SEMANA ou MES' };
  }

  return { periodo: normalizado };
}

export function calcularIntervaloPeriodo(periodo = 'SEMANA', now = null, timezone = null) {
  const referencia = nowInTimezone(timezone, now);
  const inicioSemanaDt = referencia.startOf('week');
  const fimSemanaDt = inicioSemanaDt.plus({ days: 5 });

  const inicioSemana = inicioSemanaDt.toFormat('yyyy-MM-dd');
  const fimSemana = fimSemanaDt.toFormat('yyyy-MM-dd');

  if (periodo === 'DIA') {
    const hoje = referencia.toFormat('yyyy-MM-dd');
    return { inicio: hoje, fim: hoje, inicioSemana, fimSemana };
  }

  if (periodo === 'MES') {
    return {
      inicio: referencia.startOf('month').toFormat('yyyy-MM-dd'),
      fim: referencia.endOf('month').toFormat('yyyy-MM-dd'),
      inicioSemana,
      fimSemana,
    };
  }

  return {
    inicio: inicioSemana,
    fim: fimSemana,
    inicioSemana,
    fimSemana,
  };
}

export async function getStatusAoVivo(unidadeId = undefined) {
  const rows =
    unidadeId !== undefined
      ? await laboratorioModel.findLiveStatus(unidadeId)
      : await laboratorioModel.findLiveStatus();

  return rows.map((row) => {
    const emAula = Boolean(row.hora_inicio && row.hora_fim);
    return {
      laboratorio_id: row.laboratorio_id,
      situacao: emAula ? 'EM_AULA' : 'LIVRE',
      docente: emAula ? (row.docente ?? null) : null,
      disciplina: emAula ? (row.disciplina ?? null) : null,
      hora_inicio: emAula ? row.hora_inicio : null,
      hora_fim: emAula ? row.hora_fim : null,
      proxima_reserva: row.proxima_reserva ?? null,
    };
  });
}

export async function getDashboardLaboratorio(
  id,
  periodo = 'SEMANA',
  now = null,
  { unidadeId, timezone } = {},
) {
  const laboratorio =
    unidadeId !== undefined
      ? await laboratorioModel.findById(id, unidadeId)
      : await laboratorioModel.findById(id);
  if (!laboratorio) return null;

  const { inicio, fim, inicioSemana, fimSemana } = calcularIntervaloPeriodo(periodo, now, timezone);

  const [totalAgendamentos, professoresRows, horariosRows, semanaRows] = await Promise.all([
    laboratorioModel.countAgendamentosPeriodo(id, { inicio, fim }),
    laboratorioModel.findProfessoresFrequentes(id, { inicio, fim }),
    laboratorioModel.findHorariosMaisSolicitados(id, { inicio, fim }),
    laboratorioModel.findAgendamentosSemana(id, { inicioSemana, fimSemana }),
  ]);

  return {
    laboratorio: {
      id: laboratorio.id,
      nome: laboratorio.nome,
      localizacao: laboratorio.localizacao,
      area_codigo: laboratorio.area_codigo,
    },
    periodo,
    total_agendamentos: Number(totalAgendamentos) || 0,
    professores_frequentes: professoresRows.map((item) => ({
      docente_id: item.docente_id,
      docente_nome: item.docente_nome,
      total: Number(item.total) || 0,
    })),
    horarios_mais_solicitados: horariosRows.map((item) => ({
      hora_inicio: String(item.hora_inicio).slice(0, 5),
      total: Number(item.total) || 0,
    })),
    agendamentos_semana: semanaRows.map((item) => ({
      reserva_id: item.reserva_id,
      data: String(item.data).slice(0, 10),
      hora_inicio: String(item.hora_inicio).slice(0, 5),
      hora_fim: String(item.hora_fim).slice(0, 5),
      docente_nome: item.docente_nome,
      disciplina: item.disciplina,
      status: item.status,
    })),
  };
}
