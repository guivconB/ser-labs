import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import * as passwordResetModel from '../models/passwordResetModel.js';
import * as userModel from '../models/userModel.js';
import { dispararEmail } from './emailService.js';

// Mesmos valores dos ENUMs usuarios.perfil e usuarios.turno no schema.sql
export const PERFIS = ['DOCENTE', 'TECNICO', 'COORDENACAO'];
export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];

// bcrypt só considera os primeiros 72 bytes da senha: acima disso o resto seria ignorado.
export const SENHA_MIN = 8;
export const SENHA_MAX_BYTES = 72;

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

export async function createUser({
  nome,
  email,
  perfil,
  matricula,
  curso_vinculado,
  setor,
  turno,
  area_id,
}) {
  const tempPassword = generatePassword();

  const senha_hash = await bcrypt.hash(tempPassword, 10);

  const user = await userModel.create({
    nome,
    email,
    senha_hash,
    perfil,
    matricula,
    curso_vinculado,
    setor,
    turno,
    area_id,
  });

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

  const token = jwt.sign(
    {
      id: user.id,
      perfil: user.perfil,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '8h',
    },
  );

  return {
    token,
    user: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      perfil: user.perfil,
    },
  };
}

export async function getUsers() {
  return await userModel.findAll();
}

export async function getUserById(id) {
  return await userModel.findById(id);
}

export async function updateUser(id, data) {
  return await userModel.updateById(id, data);
}

export async function deactivateUser(id) {
  return await userModel.deactivateById(id);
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
