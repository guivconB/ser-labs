import { mockError, mockResponse } from '@/shared/api';
import { PERFIS } from '../model/perfis.js';

export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];
const DEFAULT_DELAY = 0;

export const INITIAL_MOCK_USERS = [
  {
    id: 1,
    nome: 'Coordenação Geral',
    email: 'coordenacao@serlabs.edu.br',
    matricula: 'COORD-001',
    perfil: 'COORDENACAO',
    curso_vinculado: null,
    setor: 'Coordenação Acadêmica',
    turno: null,
    area_id: null,
    ativo: true,
    criado_em: '2026-02-15T10:00:00.000Z',
  },
  {
    id: 2,
    nome: 'Prof. Diego',
    email: 'docente@serlabs.edu.br',
    matricula: 'DOC-002',
    perfil: 'DOCENTE',
    curso_vinculado: 'Engenharia de Software',
    setor: null,
    turno: null,
    area_id: null,
    ativo: true,
    criado_em: '2026-02-16T11:00:00.000Z',
  },
  {
    id: 3,
    nome: 'Carla Técnica',
    email: 'tecnico@serlabs.edu.br',
    matricula: 'TEC-003',
    perfil: 'TECNICO',
    curso_vinculado: null,
    setor: null,
    turno: 'MANHA',
    area_id: 1,
    ativo: true,
    criado_em: '2026-02-17T09:00:00.000Z',
  },
  {
    id: 4,
    nome: 'Marcos Inativo',
    email: 'marcos.inativo@serlabs.edu.br',
    matricula: 'DOC-004',
    perfil: 'DOCENTE',
    curso_vinculado: 'Medicina',
    setor: null,
    turno: null,
    area_id: null,
    ativo: false,
    criado_em: '2026-01-10T08:00:00.000Z',
  },
];

let inMemoryUsers = JSON.parse(JSON.stringify(INITIAL_MOCK_USERS));

export function resetMockUsers(customUsers = null) {
  inMemoryUsers = JSON.parse(JSON.stringify(customUsers ?? INITIAL_MOCK_USERS));
}

export function mockListUsers() {
  return mockResponse(
    {
      message: 'Lista de usuários retornada com sucesso',
      data: inMemoryUsers.map((u) => ({ ...u })),
    },
    { delay: DEFAULT_DELAY },
  );
}

export function mockGetUser(id) {
  const numericId = Number(id);
  const found = inMemoryUsers.find((u) => u.id === numericId);

  if (!found) {
    return mockError('Usuário não encontrado', 404, { delay: DEFAULT_DELAY });
  }

  return mockResponse(
    {
      message: 'Usuário encontrado com sucesso',
      data: { ...found },
    },
    { delay: DEFAULT_DELAY },
  );
}

export function mockCreateUser({
  nome,
  email,
  perfil,
  matricula = null,
  curso_vinculado = null,
  setor = null,
  turno = null,
  area_id = null,
}) {
  if (!nome || !email || !perfil) {
    return mockError('nome, email e perfil são obrigatórios', 400, { delay: DEFAULT_DELAY });
  }

  const validPerfis = Object.values(PERFIS);
  if (!validPerfis.includes(perfil)) {
    return mockError(`perfil inválido. Valores aceitos: ${validPerfis.join(', ')}`, 400, {
      delay: DEFAULT_DELAY,
    });
  }

  if (turno != null && !TURNOS.includes(turno)) {
    return mockError('turno inválido', 400, { delay: DEFAULT_DELAY });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedMatricula = matricula ? matricula.trim() : null;

  const emailExists = inMemoryUsers.some((u) => u.email === normalizedEmail);
  const matriculaExists =
    normalizedMatricula && inMemoryUsers.some((u) => u.matricula === normalizedMatricula);

  if (emailExists || matriculaExists) {
    return mockError('Já existe um usuário com este email ou matrícula', 409, {
      delay: DEFAULT_DELAY,
    });
  }

  const nextId = inMemoryUsers.length > 0 ? Math.max(...inMemoryUsers.map((u) => u.id)) + 1 : 1;
  const tempPassword = `temp_${Math.random().toString(36).slice(2, 10)}`;

  const newUser = {
    id: nextId,
    nome: nome.trim(),
    email: normalizedEmail,
    matricula: normalizedMatricula,
    perfil,
    curso_vinculado: perfil === 'DOCENTE' ? (curso_vinculado ?? null) : null,
    setor: perfil === 'COORDENACAO' ? (setor ?? null) : null,
    turno: perfil === 'TECNICO' ? (turno ?? null) : null,
    area_id: area_id ? Number(area_id) : null,
    ativo: true,
    criado_em: new Date().toISOString(),
  };

  inMemoryUsers.push(newUser);

  return mockResponse(
    {
      message: 'Conta criada',
      data: {
        id: newUser.id,
        nome: newUser.nome,
        email: newUser.email,
        perfil: newUser.perfil,
      },
      tempPassword,
    },
    { delay: DEFAULT_DELAY },
  );
}

export function mockUpdateUser(id, { nome, email }) {
  const numericId = Number(id);

  if (!nome || !email) {
    return mockError('nome e email são obrigatórios', 400, { delay: DEFAULT_DELAY });
  }

  const user = inMemoryUsers.find((u) => u.id === numericId);
  if (!user) {
    return mockError('Usuário não encontrado', 404, { delay: DEFAULT_DELAY });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailInUse = inMemoryUsers.some((u) => u.id !== numericId && u.email === normalizedEmail);
  if (emailInUse) {
    return mockError('Já existe um usuário com este email', 409, { delay: DEFAULT_DELAY });
  }

  user.nome = nome.trim();
  user.email = normalizedEmail;

  return mockResponse(
    {
      message: 'Usuário atualizado com sucesso',
      data: { ...user },
    },
    { delay: DEFAULT_DELAY },
  );
}

export function mockDeactivateUser(id) {
  const numericId = Number(id);
  const user = inMemoryUsers.find((u) => u.id === numericId);

  if (!user || !user.ativo) {
    return mockError('Usuário não encontrado ou já desativado', 404, { delay: DEFAULT_DELAY });
  }

  user.ativo = false;

  return mockResponse(
    {
      message: 'Usuário desativado com sucesso',
    },
    { delay: DEFAULT_DELAY },
  );
}
