import { mockError, mockResponse } from '@/shared/api';
import { getUser as getSessionUser } from '@/shared/lib';
import { normalizeUser } from '../model/normalizeUser.js';
import { PERFIS } from '../model/perfis.js';

export { normalizeUser };

export const TURNOS = ['MANHA', 'TARDE', 'NOITE'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let mockDelay;

export function setMockDelay(ms) {
  mockDelay = ms;
}

function getDelayConfig(overrideDelay) {
  const effective = overrideDelay !== undefined ? overrideDelay : mockDelay;
  return effective !== undefined ? { delay: effective } : undefined;
}

function generateTempPassword() {
  const bytes = new Uint8Array(9);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  const base64 = btoa(binString);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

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

export function mockListUsers({ delay } = {}) {
  return mockResponse(
    {
      message: 'Lista de usuários retornada com sucesso',
      data: inMemoryUsers.map((u) => normalizeUser({ ...u })),
    },
    getDelayConfig(delay),
  );
}

export function mockGetUser(id, { delay } = {}) {
  const numericId = Number(id);
  const found = inMemoryUsers.find((u) => u.id === numericId);

  if (!found) {
    return mockError('Usuário não encontrado', 404, getDelayConfig(delay));
  }

  return mockResponse(
    {
      message: 'Usuário encontrado com sucesso',
      data: normalizeUser({ ...found }),
    },
    getDelayConfig(delay),
  );
}

export function mockCreateUser(
  {
    nome,
    email,
    perfil,
    matricula = null,
    curso_vinculado = null,
    setor = null,
    turno = null,
    area_id = null,
  },
  { delay } = {},
) {
  if (!nome || !email || !perfil) {
    return mockError('nome, email e perfil são obrigatórios', 400, getDelayConfig(delay));
  }

  if (nome.trim().length < 3) {
    return mockError('Informe seu nome completo.', 400, getDelayConfig(delay));
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return mockError('Informe um e-mail válido.', 400, getDelayConfig(delay));
  }

  const validPerfis = Object.values(PERFIS);
  if (!validPerfis.includes(perfil)) {
    return mockError(
      `perfil inválido. Valores aceitos: ${validPerfis.join(', ')}`,
      400,
      getDelayConfig(delay),
    );
  }

  if (perfil === 'TECNICO' && turno != null && !TURNOS.includes(turno)) {
    return mockError('turno inválido', 400, getDelayConfig(delay));
  }

  const normalizedMatricula = matricula ? matricula.trim() : null;

  const emailExists = inMemoryUsers.some((u) => u.email === normalizedEmail);
  const matriculaExists =
    normalizedMatricula && inMemoryUsers.some((u) => u.matricula === normalizedMatricula);

  if (emailExists || matriculaExists) {
    return mockError(
      'Já existe um usuário com este email ou matrícula',
      409,
      getDelayConfig(delay),
    );
  }

  const nextId = inMemoryUsers.length > 0 ? Math.max(...inMemoryUsers.map((u) => u.id)) + 1 : 1;
  const tempPassword = generateTempPassword();

  const newUser = {
    id: nextId,
    nome: nome.trim(),
    email: normalizedEmail,
    matricula: normalizedMatricula,
    perfil,
    curso_vinculado: null,
    setor: null,
    turno: null,
    area_id: null,
    ativo: true,
    criado_em: new Date().toISOString(),
  };

  if (perfil === 'DOCENTE') {
    newUser.curso_vinculado = curso_vinculado?.trim() || null;
  } else if (perfil === 'TECNICO') {
    newUser.turno = turno || null;
    newUser.area_id = area_id ? Number(area_id) : null;
  } else if (perfil === 'COORDENACAO') {
    newUser.setor = setor?.trim() || null;
  }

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
    getDelayConfig(delay),
  );
}

export function mockUpdateUser(id, { nome, email }, { delay } = {}) {
  const numericId = Number(id);

  if (!nome || !email) {
    return mockError('nome e email são obrigatórios', 400, getDelayConfig(delay));
  }

  const user = inMemoryUsers.find((u) => u.id === numericId);
  if (!user) {
    return mockError('Usuário não encontrado', 404, getDelayConfig(delay));
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailInUse = inMemoryUsers.some((u) => u.id !== numericId && u.email === normalizedEmail);
  if (emailInUse) {
    return mockError('Já existe um usuário com este email', 409, getDelayConfig(delay));
  }

  user.nome = nome.trim();
  user.email = normalizedEmail;

  return mockResponse(
    {
      message: 'Usuário atualizado com sucesso',
      data: normalizeUser({ ...user }),
    },
    getDelayConfig(delay),
  );
}

export function mockDeactivateUser(id, { delay } = {}) {
  const numericId = Number(id);
  const currentUser = getSessionUser();

  if (currentUser && Number(currentUser.id) === numericId) {
    return mockError('Você não pode desativar a própria conta', 403, getDelayConfig(delay));
  }

  const user = inMemoryUsers.find((u) => u.id === numericId);

  if (!user || !user.ativo) {
    return mockError('Usuário não encontrado ou já desativado', 404, getDelayConfig(delay));
  }

  user.ativo = false;

  return mockResponse(
    {
      message: 'Usuário desativado com sucesso',
    },
    getDelayConfig(delay),
  );
}

export function mockChangeOwnPassword({ senha_atual, senha_nova }, { delay } = {}) {
  if (!senha_atual || !senha_nova) {
    return mockError('senha_atual e senha_nova são obrigatórias', 400, getDelayConfig(delay));
  }
  return mockResponse({ message: 'Senha alterada com sucesso' }, getDelayConfig(delay));
}
