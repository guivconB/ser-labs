import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import * as userModel from '../models/userModel.js';

// Mesmos valores dos ENUMs usuarios.perfil e usuarios.turno no schema.sql
export const PERFIS = ['DOCENTE', 'TECNICO', 'COORDENACAO'];
export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];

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
