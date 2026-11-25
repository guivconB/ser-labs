import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import * as passwordResetModel from '../models/passwordResetModel.js';
import * as userModel from '../models/userModel.js';
import { dispararEmail } from './emailService.js';

// Mesmos valores dos ENUMs usuarios.perfil e usuarios.turno no schema.sql
export const PERFIS = ['DOCENTE', 'TECNICO', 'COORDENACAO'];
export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];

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
  const tempPassword = generatePassword();

  const senha_hash = await bcrypt.hash(tempPassword, 10);

  const payload = {
    nome,
    email,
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

export async function loginUser({ email, senha }) {
  const user = await userModel.findByEmail(email);

  if (!user || !user.ativo) {
    throw new Error('Email ou senha inválidos');
  }

  const passwordMatch = await bcrypt.compare(senha, user.senha_hash);

  if (!passwordMatch) {
    throw new Error('Email ou senha inválidos');
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET não configurado');
  }

  const unidades =
    typeof userModel.findUserUnits === 'function'
      ? ((await userModel.findUserUnits(user.id)) ?? [])
      : [];

  const defaultUnitId = Number(user.unidade_id) || unidades[0]?.id || 1;
  const activeUnit =
    unidades.find((u) => Number(u.id) === defaultUnitId) ??
    unidades.find((u) => u.padrao) ??
    unidades[0] ??
    null;

  const activePerfil = activeUnit?.perfil ?? user.perfil;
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

export async function updateUser(id, data) {
  if (typeof userModel.findStatusById === 'function') {
    const status = await userModel.findStatusById(id);
    if (status?.anonimizado_em != null) {
      throw new UsuarioAnonimizadoError('Não é possível editar uma conta anonimizada pela LGPD');
    }
  }
  return await userModel.updateById(id, data);
}

export async function deactivateUser(id) {
  return await userModel.deactivateById(id);
}

export async function reactivateUser(id, unidadeId = undefined) {
  const status =
    unidadeId !== undefined
      ? await userModel.findStatusById(id, unidadeId)
      : await userModel.findStatusById(id);

  if (!status) {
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

// Não devolve nada de propósito: quem chama responde igual exista ou não a conta,
// para a rota não revelar quais emails estão cadastrados.
export async function requestPasswordReset(email) {
  const user = await userModel.findByEmail(email);

  if (!user || !user.ativo) return;
  if (await passwordResetModel.hasRecentToken(user.id, INTERVALO_ENTRE_PEDIDOS_SEG)) return;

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
}
