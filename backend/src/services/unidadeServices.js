import { DateTime } from 'luxon';
import * as unidadeModel from '../models/unidadeModel.js';

const MAX_CODIGO = 30;
const MAX_NOME = 120;
const MAX_CIDADE = 80;
const MAX_TIMEZONE = 64;

export function isValidUnidadeId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

export function validateUnidade(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dados da unidade inválidos' };
  }

  const codigo = typeof body.codigo === 'string' ? body.codigo.trim().toUpperCase() : '';
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const cidade = typeof body.cidade === 'string' ? body.cidade.trim() : '';
  const uf = typeof body.uf === 'string' ? body.uf.trim().toUpperCase() : '';
  let timezone;
  if (body.timezone === undefined) {
    timezone = partial ? undefined : 'America/Maceio';
  } else if (body.timezone === null || String(body.timezone).trim() === '') {
    if (partial) {
      return { error: 'timezone inválido' };
    }
    timezone = 'America/Maceio';
  } else {
    timezone = String(body.timezone).trim();
  }

  if (!codigo || !nome || !cidade || !uf) {
    return { error: 'codigo, nome, cidade e uf são obrigatórios' };
  }

  if (codigo.length > MAX_CODIGO || !/^[A-Z0-9_-]+$/.test(codigo)) {
    return {
      error: `codigo deve ter até ${MAX_CODIGO} caracteres alfanuméricos`,
    };
  }

  if (nome.length > MAX_NOME) {
    return { error: `nome deve ter no máximo ${MAX_NOME} caracteres` };
  }

  if (cidade.length > MAX_CIDADE) {
    return { error: `cidade deve ter no máximo ${MAX_CIDADE} caracteres` };
  }

  if (!/^[A-Z]{2}$/.test(uf)) {
    return { error: 'uf deve ter 2 letras (ex.: SE, SP, AM)' };
  }

  if (
    timezone !== undefined &&
    (timezone.length > MAX_TIMEZONE || !DateTime.local().setZone(timezone).isValid)
  ) {
    return { error: 'timezone inválido' };
  }

  let instituicao_id = 1;
  if (body.instituicao_id !== undefined && body.instituicao_id !== null) {
    const parsedInst = Number(body.instituicao_id);
    if (!isValidUnidadeId(parsedInst)) {
      return { error: 'instituicao_id inválido' };
    }
    instituicao_id = parsedInst;
  }

  if (partial && body.ativo !== undefined && typeof body.ativo !== 'boolean') {
    return { error: 'ativo deve ser booleano' };
  }

  const data = {
    instituicao_id,
    codigo,
    nome,
    cidade,
    uf,
  };

  if (timezone !== undefined) {
    data.timezone = timezone;
  }

  if (body.ativo !== undefined) {
    data.ativo = Boolean(body.ativo);
  }

  return { data };
}

export async function getMinhasUnidades(usuarioId) {
  return await unidadeModel.findByUsuario(usuarioId);
}

export async function getUnidades(filtros = {}) {
  return await unidadeModel.findAll(filtros);
}

export async function getUnidadeById(id) {
  return await unidadeModel.findById(id);
}

export async function createUnidade(data) {
  return await unidadeModel.create(data);
}

export async function updateUnidade(id, data) {
  const existing = await unidadeModel.findById(id);
  if (!existing) return null;
  return await unidadeModel.updateById(id, {
    ...data,
    timezone: data.timezone ?? existing.timezone,
    ativo: data.ativo ?? existing.ativo,
  });
}
