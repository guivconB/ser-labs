import { jest } from '@jest/globals';

// Usuário como o model devolve nas consultas públicas (sem senha_hash).
export function buildUser(overrides = {}) {
  return {
    id: 10,
    nome: 'Maria Souza',
    email: 'maria@faculdade.edu.br',
    matricula: null,
    perfil: 'DOCENTE',
    curso_vinculado: 'Enfermagem',
    setor: null,
    turno: null,
    area_id: null,
    ativo: 1,
    criado_em: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

// Linha completa da tabela usuarios, como findByEmail devolve no login.
export function buildUserRow(overrides = {}) {
  return { ...buildUser(), senha_hash: '$2b$04$hash-falso', ...overrides };
}

// Laboratório como o model devolve (com o código da área e ativo já em boolean).
export function buildLaboratorio(overrides = {}) {
  return {
    id: 5,
    area_id: 1,
    area_codigo: 'SAUDE',
    nome: 'Laboratório de Anatomia',
    localizacao: 'Bloco B, sala 204',
    capacidade: 35,
    descricao: null,
    ativo: true,
    ...overrides,
  };
}

// Erro no formato que o mysql2 lança (usado para simular violações de constraint).
export function mysqlError(code) {
  const error = new Error(`Erro simulado do MySQL: ${code}`);
  error.code = code;
  return error;
}

// Resposta falsa do Express para testar middlewares sem subir servidor.
export function createRes() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}
