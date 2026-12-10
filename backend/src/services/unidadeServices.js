import { DateTime } from 'luxon';
import { nowInTimezone } from '../config/timezone.js';
import * as unidadeModel from '../models/unidadeModel.js';
import * as userModel from '../models/userModel.js';

export class UnidadeComReservasFuturasError extends Error {}
export class UnidadeComVinculosAtivosError extends Error {}

const PERFIS_VINCULO = ['DOCENTE', 'TECNICO', 'COORDENACAO'];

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

export async function getMinhasUnidades(usuarioId, perfil = null) {
  if (perfil === 'ADMIN') {
    const todas = await unidadeModel.findAll({ ativo: true });
    return todas.map((u) => ({
      ...u,
      perfil: 'ADMIN',
      padrao: Number(u.id) === 1,
    }));
  }
  return await unidadeModel.findByUsuario(usuarioId);
}

export async function getUnidades(filtros = {}, { usuarioId, perfil } = {}) {
  if (perfil === 'COORDENACAO' && typeof unidadeModel.findByCoordenacao === 'function') {
    return await unidadeModel.findByCoordenacao(usuarioId, filtros);
  }
  return await unidadeModel.findAll(filtros);
}

export async function getUnidadeById(id) {
  return await unidadeModel.findById(id);
}

export async function createUnidade(data) {
  return await unidadeModel.create(data);
}

export async function updateUnidade(id, data, { onExisting } = {}) {
  const existing = await unidadeModel.findById(id);
  if (!existing) return null;
  if (typeof onExisting === 'function') onExisting(existing);

  const nextAtivo = data.ativo ?? existing.ativo;
  if (existing.ativo && nextAtivo === false) {
    if (typeof unidadeModel.countFutureActiveReservations === 'function') {
      const hojeSql = nowInTimezone(existing.timezone).toFormat('yyyy-MM-dd');
      const reservasFuturas = await unidadeModel.countFutureActiveReservations(id, hojeSql);
      if (reservasFuturas > 0) {
        throw new UnidadeComReservasFuturasError(
          `Não é possível desativar a unidade porque há ${reservasFuturas} reserva(s) futura(s) pendente(s) ou aprovada(s).`,
        );
      }
    }

    if (typeof unidadeModel.countActiveUserLinks === 'function') {
      const vinculosAtivos = await unidadeModel.countActiveUserLinks(id);
      if (vinculosAtivos > 0) {
        throw new UnidadeComVinculosAtivosError(
          `Não é possível desativar a unidade porque há ${vinculosAtivos} vínculo(s) de usuário ativo(s). Desative ou transfira os vínculos antes.`,
        );
      }
    }
  }

  return await unidadeModel.updateById(id, {
    ...data,
    timezone: data.timezone ?? existing.timezone,
    ativo: nextAtivo,
  });
}

export function validateVinculo(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dados do vínculo inválidos' };
  }

  const usuario_id = Number(body.usuario_id);
  if (!isValidUnidadeId(usuario_id)) {
    return { error: 'usuario_id inválido' };
  }

  const perfil = typeof body.perfil === 'string' ? body.perfil.trim().toUpperCase() : '';
  if (!PERFIS_VINCULO.includes(perfil)) {
    return { error: `perfil inválido. Valores aceitos: ${PERFIS_VINCULO.join(', ')}` };
  }

  let area_id = null;
  if (body.area_id !== undefined && body.area_id !== null && body.area_id !== '') {
    const parsedArea = Number(body.area_id);
    if (!isValidUnidadeId(parsedArea)) {
      return { error: 'area_id inválido' };
    }
    area_id = parsedArea;
  }

  if (perfil === 'TECNICO' && !area_id) {
    return { error: 'area_id é obrigatório para vínculo com perfil TECNICO' };
  }

  if (body.padrao !== undefined && typeof body.padrao !== 'boolean') {
    return { error: 'padrao deve ser booleano' };
  }

  if (body.ativo !== undefined && typeof body.ativo !== 'boolean') {
    return { error: 'ativo deve ser booleano' };
  }

  return {
    data: {
      usuario_id,
      perfil,
      area_id,
      padrao: body.padrao ?? false,
      ativo: body.ativo ?? true,
    },
  };
}

export async function getVinculosByUnidade(unidadeId) {
  return await unidadeModel.findVinculos(unidadeId);
}

export async function upsertVinculo(unidadeId, payload) {
  const user = await userModel.findById(payload.usuario_id);
  if (!user || user.perfil === 'ADMIN') {
    return null;
  }
  return await unidadeModel.upsertVinculo({
    unidade_id: unidadeId,
    ...payload,
  });
}

export async function removeVinculo(unidadeId, usuarioId) {
  const user = await userModel.findById(usuarioId);
  if (!user || user.perfil === 'ADMIN') {
    return false;
  }
  return await unidadeModel.deactivateVinculo(unidadeId, usuarioId);
}
