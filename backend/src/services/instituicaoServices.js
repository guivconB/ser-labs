import * as instituicaoModel from '../models/instituicaoModel.js';

const MAX_CODIGO = 30;
const MAX_NOME = 120;
const MAX_CNPJ = 18;
const MAX_DOMINIO = 120;
const DOMAIN_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export class InstituicaoComUnidadesAtivasError extends Error {}

export function isValidInstituicaoId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

export function validateInstituicao(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dados da instituição inválidos' };
  }

  const codigo = typeof body.codigo === 'string' ? body.codigo.trim().toUpperCase() : '';
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const cnpj = typeof body.cnpj === 'string' && body.cnpj.trim() !== '' ? body.cnpj.trim() : null;
  const dominio_email =
    typeof body.dominio_email === 'string' && body.dominio_email.trim() !== ''
      ? body.dominio_email.trim().toLowerCase().replace(/^@/, '')
      : null;

  if (!codigo || !nome) {
    return { error: 'codigo e nome são obrigatórios' };
  }

  if (codigo.length > MAX_CODIGO || !/^[A-Z0-9_-]+$/.test(codigo)) {
    return { error: `codigo deve ter até ${MAX_CODIGO} caracteres alfanuméricos` };
  }

  if (nome.length > MAX_NOME) {
    return { error: `nome deve ter no máximo ${MAX_NOME} caracteres` };
  }

  if (cnpj && cnpj.length > MAX_CNPJ) {
    return { error: `cnpj deve ter no máximo ${MAX_CNPJ} caracteres` };
  }

  if (dominio_email && (dominio_email.length > MAX_DOMINIO || !DOMAIN_REGEX.test(dominio_email))) {
    return { error: 'dominio_email inválido' };
  }

  if (partial && body.ativo !== undefined && typeof body.ativo !== 'boolean') {
    return { error: 'ativo deve ser booleano' };
  }

  const data = {
    codigo,
    nome,
    cnpj,
    dominio_email,
  };

  if (body.ativo !== undefined) {
    data.ativo = Boolean(body.ativo);
  }

  return { data };
}

export async function getInstituicoes(filtros = {}) {
  return await instituicaoModel.findAll(filtros);
}

export async function getInstituicaoById(id) {
  return await instituicaoModel.findById(id);
}

export async function createInstituicao(data) {
  return await instituicaoModel.create(data);
}

export async function updateInstituicao(id, data, { onExisting } = {}) {
  const existing = await instituicaoModel.findById(id);
  if (!existing) return null;
  if (typeof onExisting === 'function') onExisting(existing);

  const nextAtivo = data.ativo ?? existing.ativo;
  if (existing.ativo && nextAtivo === false) {
    const activeUnits = await instituicaoModel.countActiveUnidades(id);
    if (activeUnits > 0) {
      throw new InstituicaoComUnidadesAtivasError(
        `Não é possível desativar a instituição porque há ${activeUnits} unidade(s) ativa(s) vinculada(s). Desative as unidades antes.`,
      );
    }
  }

  return await instituicaoModel.updateById(id, {
    ...data,
    ativo: nextAtivo,
  });
}
