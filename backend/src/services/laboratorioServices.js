import * as laboratorioModel from '../models/laboratorioModel.js';

// Limites das colunas em laboratorios (schema.sql)
const MAX_NOME = 100;
const MAX_LOCALIZACAO = 120;
const MAX_CAPACIDADE = 65535; // SMALLINT UNSIGNED

export function isValidId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function textoOpcional(valor) {
  if (valor == null) return null;
  const texto = String(valor).trim();
  return texto === '' ? null : texto;
}

// Valida o corpo de criação/edição. Devolve { error } ou { data } com os campos já normalizados.
export function validateLaboratorio(body) {
  const { area_id, nome, localizacao, capacidade, descricao } = body ?? {};

  const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';

  if (!nomeLimpo || area_id == null || capacidade == null) {
    return { error: 'nome, area_id e capacidade são obrigatórios' };
  }

  if (nomeLimpo.length > MAX_NOME) {
    return { error: `nome deve ter no máximo ${MAX_NOME} caracteres` };
  }

  if (!isValidId(area_id)) {
    return { error: 'area_id inválido' };
  }

  if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > MAX_CAPACIDADE) {
    return { error: `capacidade deve ser um número inteiro entre 1 e ${MAX_CAPACIDADE}` };
  }

  const localizacaoLimpa = textoOpcional(localizacao);

  if (localizacaoLimpa && localizacaoLimpa.length > MAX_LOCALIZACAO) {
    return { error: `localizacao deve ter no máximo ${MAX_LOCALIZACAO} caracteres` };
  }

  return {
    data: {
      area_id,
      nome: nomeLimpo,
      localizacao: localizacaoLimpa,
      capacidade,
      descricao: textoOpcional(descricao),
    },
  };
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

export async function getLaboratorioById(id) {
  return await laboratorioModel.findById(id);
}

export async function updateLaboratorio(id, data) {
  return await laboratorioModel.updateById(id, data);
}

export async function deactivateLaboratorio(id) {
  return await laboratorioModel.deactivateById(id);
}
