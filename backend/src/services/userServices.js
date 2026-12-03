import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { parse } from 'csv-parse/sync';
import jwt from 'jsonwebtoken';
import * as passwordResetModel from '../models/passwordResetModel.js';
import * as userModel from '../models/userModel.js';
import { dispararEmail } from './emailService.js';

// Mesmos valores dos ENUMs usuarios.perfil e usuarios.turno no schema.sql
export const PERFIS = ['DOCENTE', 'TECNICO', 'COORDENACAO'];
export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_ALLOWED_EMAIL_DOMAINS = [
  'serlabs.edu.br',
  'faculdade.edu.br',
  'sereducacional.com',
  'uninassau.edu.br',
];

function invalidEmailError(message) {
  const error = new Error(message);
  error.code = 'INVALID_EMAIL';
  return error;
}

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

async function resolveAllowedDomains(unidadeId = undefined) {
  const envRaw = process.env.ALLOWED_EMAIL_DOMAINS;
  if (typeof envRaw === 'string' && envRaw.trim() !== '') {
    return envRaw
      .split(',')
      .map((item) => item.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);
  }

  const domains = new Set(DEFAULT_ALLOWED_EMAIL_DOMAINS);
  if (process.env.NODE_ENV === 'test') {
    domains.add('teste-integracao.serlabs');
  }
  if (unidadeId != null && typeof userModel.findInstitutionDomainByUnidadeId === 'function') {
    const instDomain = await userModel.findInstitutionDomainByUnidadeId(unidadeId);
    if (typeof instDomain === 'string' && instDomain.trim() !== '') {
      domains.add(instDomain.trim().toLowerCase().replace(/^@/, ''));
    }
  }
  return [...domains];
}

export async function validateInstitutionalEmail(email, { unidade_id } = {}) {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 160 || !EMAIL_FORMAT_REGEX.test(normalized)) {
    throw invalidEmailError('email inválido');
  }

  const domain = normalized.split('@')[1];
  const allowedDomains = await resolveAllowedDomains(unidade_id);
  const isAllowed = allowedDomains.some(
    (allowed) => domain === allowed || domain.endsWith(`.${allowed}`),
  );

  if (!isAllowed) {
    throw invalidEmailError(
      `Domínio de e-mail não permitido. Utilize um e-mail institucional (${allowedDomains.join(', ')})`,
    );
  }

  return normalized;
}

const VALIDADE_DO_LINK_MIN = 60;
// Intervalo mínimo entre dois pedidos do mesmo usuário, para a rota pública de
// "esqueci a senha" não virar um jeito de encher a caixa de entrada de alguém.
const INTERVALO_ENTRE_PEDIDOS_SEG = 60;

function generatePassword() {
  return randomBytes(9).toString('base64url');
}

export async function validateActiveUser(id) {
  const user = await userModel.findActiveById(id);

  if (!user || Number(user.ativo) !== 1) {
    return null;
  }

  return user;
}

export function hasUnitAccessValidator() {
  return typeof userModel.findUserUnitLink === 'function';
}

export async function validateUserUnitAccess(usuarioId, unidadeId) {
  if (typeof userModel.findUserUnitLink !== 'function') {
    return null;
  }
  return await userModel.findUserUnitLink(usuarioId, unidadeId);
}

export async function validateAdminUnitAccess(unidadeId) {
  if (typeof userModel.findActiveUnitById !== 'function') {
    return { id: unidadeId };
  }
  return await userModel.findActiveUnitById(unidadeId);
}

export async function createUser({
  nome,
  email,
  perfil,
  matricula,
  curso_vinculado,
  setor,
  turno,
  area_id,
  unidade_id,
}) {
  const normalizedEmail = await validateInstitutionalEmail(email, { unidade_id });
  const tempPassword = generatePassword();

  const senha_hash = await bcrypt.hash(tempPassword, 10);

  const payload = {
    nome: typeof nome === 'string' ? nome.trim() : nome,
    email: normalizedEmail,
    senha_hash,
    perfil,
    matricula,
    curso_vinculado,
    setor,
    turno,
    area_id,
  };
  if (unidade_id !== undefined) {
    payload.unidade_id = unidade_id;
  }

  const user = await userModel.create(payload);

  if (user?.id && typeof userModel.linkUserToUnit === 'function') {
    await userModel.linkUserToUnit({
      usuario_id: user.id,
      unidade_id: unidade_id ?? user.unidade_id ?? 1,
      perfil,
      area_id: area_id ?? null,
      padrao: true,
      ativo: true,
    });
  }

  return {
    user,
    tempPassword,
  };
}

function invalidCredentialsError(motivo, user = null) {
  const error = new Error('Email ou senha inválidos');
  error.auditContext = {
    motivo,
    usuarioId: user?.id ?? null,
    perfil: user?.perfil ?? null,
    unidadeId: user?.unidade_id ?? null,
  };
  return error;
}

export async function loginUser({ email, senha }) {
  const normalizedEmail = normalizeEmail(email);
  const user = await userModel.findByEmail(normalizedEmail);

  if (!user) {
    throw invalidCredentialsError('EMAIL_INEXISTENTE');
  }

  if (!user.ativo) {
    throw invalidCredentialsError('CONTA_INATIVA', user);
  }

  const passwordMatch = await bcrypt.compare(senha, user.senha_hash);

  if (!passwordMatch) {
    throw invalidCredentialsError('SENHA_INCORRETA', user);
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET não configurado');
  }

  const isAdmin = user.perfil === 'ADMIN';
  let unidades = [];
  if (isAdmin && typeof userModel.findAllActiveUnits === 'function') {
    const allUnits = (await userModel.findAllActiveUnits()) ?? [];
    unidades = allUnits.map((u) => ({
      ...u,
      perfil: 'ADMIN',
      padrao: Number(u.id) === Number(user.unidade_id || 1),
    }));
  } else if (typeof userModel.findUserUnits === 'function') {
    unidades = (await userModel.findUserUnits(user.id)) ?? [];
  }

  const defaultUnitId = Number(user.unidade_id) || unidades[0]?.id || 1;
  const activeUnit =
    unidades.find((u) => Number(u.id) === defaultUnitId) ??
    unidades.find((u) => u.padrao) ??
    unidades[0] ??
    null;

  const activePerfil = isAdmin ? 'ADMIN' : (activeUnit?.perfil ?? user.perfil);
  const jwtPayload = {
    id: user.id,
    perfil: activePerfil,
    unidade_id: activeUnit?.id ?? defaultUnitId,
  };
  if (activeUnit?.instituicao_id) {
    jwtPayload.instituicao_id = activeUnit.instituicao_id;
  }

  const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, {
    expiresIn: '8h',
  });

  const userPayload = {
    id: user.id,
    nome: user.nome,
    email: user.email,
    perfil: activePerfil,
    must_change_password: Boolean(Number(user.must_change_password)),
  };

  if (user.unidade_id != null || activeUnit != null) {
    userPayload.unidade_id = activeUnit?.id ?? Number(user.unidade_id);
  }
  if (activeUnit) {
    userPayload.unidade = activeUnit;
  }
  if (unidades.length > 0) {
    userPayload.unidades = unidades;
  }

  return {
    token,
    user: userPayload,
  };
}

export const SENHA_MIN = 8;
// bcrypt só considera os primeiros 72 bytes
export const SENHA_MAX = 72;

export class SenhaInvalidaError extends Error {}
export class UsuarioAnonimizadoError extends Error {}
export class UltimoAdminError extends Error {}

export async function changePassword(id, { senha_atual, senha_nova }) {
  const hashAtual = await userModel.findPasswordHashById(id);

  if (!hashAtual || !(await bcrypt.compare(senha_atual, hashAtual))) {
    throw new SenhaInvalidaError('Senha atual incorreta');
  }

  if (senha_nova === senha_atual) {
    throw new SenhaInvalidaError('A nova senha deve ser diferente da senha atual');
  }

  const senha_hash = await bcrypt.hash(senha_nova, 10);

  return await userModel.updatePasswordById(id, senha_hash);
}

export async function getUsers(unidadeId = undefined) {
  if (unidadeId !== undefined) {
    return await userModel.findAll(unidadeId);
  }
  return await userModel.findAll();
}

export async function getUserById(id) {
  const user = await userModel.findById(id);
  if (!user) return null;

  if (typeof userModel.findUserUnits === 'function') {
    const unidades = (await userModel.findUserUnits(id)) ?? [];
    if (unidades.length > 0) {
      const activeUnit =
        unidades.find((u) => Number(u.id) === Number(user.unidade_id)) ??
        unidades.find((u) => u.padrao) ??
        unidades[0];
      return {
        ...user,
        unidade_id: activeUnit?.id ?? user.unidade_id ?? 1,
        unidade: activeUnit ?? null,
        unidades,
      };
    }
  }

  return user;
}

export async function updateUser(id, data, { unidade_id } = {}) {
  const normalizedEmail = await validateInstitutionalEmail(data.email, { unidade_id });
  if (typeof userModel.findStatusById === 'function') {
    const status = await userModel.findStatusById(id);
    if (status?.anonimizado_em != null) {
      throw new UsuarioAnonimizadoError('Não é possível editar uma conta anonimizada pela LGPD');
    }
  }
  return await userModel.updateById(id, {
    ...data,
    nome: typeof data.nome === 'string' ? data.nome.trim() : data.nome,
    email: normalizedEmail,
  });
}

export async function deactivateUser(id) {
  if (
    typeof userModel.findById === 'function' &&
    typeof userModel.countActiveByPerfil === 'function'
  ) {
    const target = await userModel.findById(id);
    if (target?.perfil === 'ADMIN' && Number(target.ativo) === 1) {
      const totalAdmins = await userModel.countActiveByPerfil('ADMIN');
      if (totalAdmins <= 1) {
        throw new UltimoAdminError('Não é possível desativar a única conta ADMIN ativa do sistema');
      }
    }
  }
  return await userModel.deactivateById(id);
}

export async function reactivateUser(id, unidadeId = undefined, { callerPerfil } = {}) {
  const status =
    unidadeId !== undefined
      ? await userModel.findStatusById(id, unidadeId)
      : await userModel.findStatusById(id);

  if (!status || (status.perfil === 'ADMIN' && callerPerfil !== 'ADMIN')) {
    return null;
  }

  if (status.anonimizado_em != null) {
    throw new UsuarioAnonimizadoError('Não é possível reativar uma conta anonimizada pela LGPD');
  }

  if (Number(status.ativo) === 1) {
    return await getUserById(id);
  }

  const reactivated = await userModel.reactivateById(id);
  if (!reactivated) {
    const latestStatus =
      unidadeId !== undefined
        ? await userModel.findStatusById(id, unidadeId)
        : await userModel.findStatusById(id);
    if (latestStatus?.anonimizado_em != null) {
      throw new UsuarioAnonimizadoError('Não é possível reativar uma conta anonimizada pela LGPD');
    }
    return null;
  }

  return await getUserById(id);
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function frontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

// A resposta é sempre undefined (exista ou não a conta), para não revelar quais emails
// estão cadastrados. O callback opcional onAudit permite registrar na trilha interna sem expor na API.
export async function requestPasswordReset(email, { onAudit } = {}) {
  const user = await userModel.findByEmail(normalizeEmail(email));

  if (!user || !user.ativo) {
    onAudit?.({
      enviado: false,
      motivo: !user ? 'EMAIL_INEXISTENTE' : 'CONTA_INATIVA',
      usuarioId: user?.id ?? null,
      perfil: user?.perfil ?? null,
      unidadeId: user?.unidade_id ?? null,
    });
    return;
  }
  if (await passwordResetModel.hasRecentToken(user.id, INTERVALO_ENTRE_PEDIDOS_SEG)) {
    onAudit?.({
      enviado: false,
      motivo: 'INTERVALO_MINIMO',
      usuarioId: user.id,
      perfil: user.perfil ?? null,
      unidadeId: user.unidade_id ?? null,
    });
    return;
  }

  const token = randomBytes(32).toString('base64url');
  await passwordResetModel.createToken(user.id, hashToken(token), VALIDADE_DO_LINK_MIN);

  dispararEmail({
    para: user.email,
    tipo: 'redefinir-senha',
    dados: {
      nome: user.nome,
      link: `${frontendUrl()}/redefinir-senha?token=${token}`,
      validadeMin: VALIDADE_DO_LINK_MIN,
    },
  });

  onAudit?.({
    enviado: true,
    usuarioId: user.id,
    perfil: user.perfil ?? null,
    unidadeId: user.unidade_id ?? null,
  });
}

export async function resetPassword({ token, novaSenha }) {
  const senha_hash = await bcrypt.hash(novaSenha, 10);
  const user = await passwordResetModel.resetPasswordWithToken(hashToken(token), senha_hash);

  if (!user) {
    const error = new Error('Link de redefinição inválido ou expirado');
    error.code = 'INVALID_RESET_TOKEN';
    throw error;
  }

  dispararEmail({ para: user.email, tipo: 'senha-alterada', dados: { nome: user.nome } });

  return {
    usuarioId: user.id ?? null,
    perfil: user.perfil ?? null,
    unidadeId: user.unidade_id ?? null,
  };
}

export async function importUsersFromCsv(buffer, { unidade_id } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const error = new Error('Arquivo CSV vazio');
    error.code = 'INVALID_CSV';
    throw error;
  }

  const content = buffer
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!content) {
    const error = new Error('Arquivo CSV vazio');
    error.code = 'INVALID_CSV';
    throw error;
  }

  let records;
  try {
    records = parse(content, {
      columns: (header) => header.map((col) => String(col).trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      delimiter: [',', ';'],
      relax_column_count: true,
    });
  } catch {
    const error = new Error('Arquivo CSV inválido ou malformado');
    error.code = 'INVALID_CSV';
    throw error;
  }

  if (!Array.isArray(records) || records.length === 0) {
    const error = new Error('O arquivo CSV não possui linhas de dados');
    error.code = 'INVALID_CSV';
    throw error;
  }

  let criados = 0;
  const erros = [];

  for (const [index, row] of records.entries()) {
    const linha = index + 2;
    try {
      const nome = typeof row.nome === 'string' ? row.nome.trim() : '';
      if (!nome || nome.length > 120) {
        erros.push({ linha, motivo: 'nome é obrigatório (até 120 caracteres)' });
        continue;
      }

      const email = await validateInstitutionalEmail(row.email, { unidade_id });

      const perfil = typeof row.perfil === 'string' ? row.perfil.trim().toUpperCase() : '';
      if (!PERFIS.includes(perfil)) {
        erros.push({
          linha,
          motivo: `perfil inválido. Valores aceitos: ${PERFIS.join(', ')}`,
        });
        continue;
      }

      const matricula =
        typeof row.matricula === 'string' && row.matricula.trim() !== ''
          ? row.matricula.trim()
          : null;
      if (matricula && matricula.length > 30) {
        erros.push({ linha, motivo: 'matricula deve ter até 30 caracteres' });
        continue;
      }

      const curso_vinculado =
        perfil === 'DOCENTE' &&
        typeof row.curso_vinculado === 'string' &&
        row.curso_vinculado.trim()
          ? row.curso_vinculado.trim()
          : null;
      const setor =
        perfil === 'COORDENACAO' && typeof row.setor === 'string' && row.setor.trim()
          ? row.setor.trim()
          : null;

      let turno = null;
      if (perfil === 'TECNICO' && typeof row.turno === 'string' && row.turno.trim() !== '') {
        turno = row.turno.trim().toUpperCase();
        if (!TURNOS.includes(turno)) {
          erros.push({
            linha,
            motivo: `turno inválido. Valores aceitos: ${TURNOS.join(', ')}`,
          });
          continue;
        }
      }

      let area_id = null;
      if (perfil === 'TECNICO') {
        const rawArea = row.area_id ?? '';
        const parsedArea = Number(rawArea);
        if (!Number.isSafeInteger(parsedArea) || parsedArea <= 0) {
          erros.push({ linha, motivo: 'area_id é obrigatório para perfil TECNICO' });
          continue;
        }
        area_id = parsedArea;
      }

      await createUser({
        nome,
        email,
        perfil,
        matricula,
        curso_vinculado,
        setor,
        turno,
        area_id,
        unidade_id,
      });

      criados += 1;
    } catch (error) {
      if (error.code === 'INVALID_EMAIL') {
        erros.push({ linha, motivo: error.message });
      } else if (error.code === 'ER_DUP_ENTRY') {
        erros.push({ linha, motivo: 'E-mail ou matrícula já cadastrado' });
      } else if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        erros.push({ linha, motivo: 'area_id não corresponde a nenhuma área cadastrada' });
      } else {
        erros.push({ linha, motivo: error.message || 'Erro ao processar linha' });
      }
    }
  }

  return { criados, erros };
}

function normalizeOptionalString(value, fieldName, maxLength) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    const err = new Error(`${fieldName} deve ser um texto válido`);
    err.code = 'INVALID_PROFILE_DATA';
    throw err;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) {
    const err = new Error(`${fieldName} deve ter no máximo ${maxLength} caracteres`);
    err.code = 'INVALID_PROFILE_DATA';
    throw err;
  }
  return trimmed;
}

/**
 * Atualiza apenas dados não-sensíveis do próprio usuário logado em /minha-conta.
 */
export async function updateOwnProfile(userId, payload = {}) {
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(payload, 'nome')) {
    if (typeof payload.nome !== 'string' || !payload.nome.trim()) {
      const err = new Error('nome não pode ser vazio');
      err.code = 'INVALID_PROFILE_DATA';
      throw err;
    }
    const nome = payload.nome.trim();
    if (nome.length > 120) {
      const err = new Error('nome deve ter no máximo 120 caracteres');
      err.code = 'INVALID_PROFILE_DATA';
      throw err;
    }
    updates.nome = nome;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'matricula')) {
    updates.matricula = normalizeOptionalString(payload.matricula, 'matricula', 30);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'curso_vinculado')) {
    updates.curso_vinculado = normalizeOptionalString(
      payload.curso_vinculado,
      'curso_vinculado',
      120,
    );
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'setor')) {
    updates.setor = normalizeOptionalString(payload.setor, 'setor', 80);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'turno')) {
    if (payload.turno === null || payload.turno === '') {
      updates.turno = null;
    } else if (typeof payload.turno !== 'string' || !TURNOS.includes(payload.turno)) {
      const err = new Error(`turno inválido. Valores aceitos: ${TURNOS.join(', ')}`);
      err.code = 'INVALID_PROFILE_DATA';
      throw err;
    } else {
      updates.turno = payload.turno;
    }
  }

  if (Object.keys(updates).length === 0) {
    const err = new Error('Informe ao menos um campo permitido para atualização');
    err.code = 'INVALID_PROFILE_DATA';
    throw err;
  }

  const updated = await userModel.updateOwnProfile(userId, updates);
  if (!updated) return null;
  return updated;
}
