import * as laboratorioModel from '../models/laboratorioModel.js';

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

export async function getLaboratorioById(id) {
  return await laboratorioModel.findById(id);
}

export async function getEquipamentosDoLaboratorio(id) {
  return await laboratorioModel.findEquipamentos(id);
}

export async function updateLaboratorio(id, data) {
  return await laboratorioModel.updateById(id, data);
}

export async function deactivateLaboratorio(id) {
  return await laboratorioModel.deactivateById(id);
}

// Reativa e devolve o laboratório atualizado, ou null se ele não existe ou já está ativo.
export async function reactivateLaboratorio(id) {
  const reactivated = await laboratorioModel.reactivateById(id);
  if (!reactivated) return null;

  return await laboratorioModel.findById(id);
}

export async function getDisponibilidade(id, filtros) {
  const laboratorio = await laboratorioModel.findById(id);
  if (!laboratorio) return null;
  return await laboratorioModel.availability(id, filtros);
}

export const getRegrasDisponibilidade = (id) => laboratorioModel.availabilityRules(id);
