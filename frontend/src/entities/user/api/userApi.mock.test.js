import { clearSession, saveSession } from '@/shared/lib';
import {
  INITIAL_MOCK_USERS,
  mockCreateUser,
  mockDeactivateUser,
  mockGetUser,
  mockListUsers,
  mockUpdateUser,
  normalizeUser,
  resetMockUsers,
  setMockDelay,
} from './userApi.mock.js';

describe('userApi.mock (CRUD em memória)', () => {
  beforeEach(() => {
    clearSession();
    resetMockUsers();
    setMockDelay(0);
  });

  afterEach(() => {
    clearSession();
  });

  it('mockListUsers retorna os usuários iniciais com ativo normalizado para boolean', async () => {
    const response = await mockListUsers();
    expect(response.message).toBe('Lista de usuários retornada com sucesso');
    expect(response.data).toHaveLength(INITIAL_MOCK_USERS.length);
    expect(response.data[0].email).toBe('coordenacao@serlabs.edu.br');
    expect(typeof response.data[0].ativo).toBe('boolean');
  });

  it('mockGetUser retorna o usuário pelo ID ou 404 se inexistente', async () => {
    const response = await mockGetUser(1);
    expect(response.data.id).toBe(1);
    expect(response.data.nome).toBe('Coordenação Geral');
    expect(response.data.ativo).toBe(true);

    await expect(mockGetUser(999)).rejects.toMatchObject({
      message: 'Usuário não encontrado',
      status: 404,
    });
  });

  it('mockCreateUser adiciona novo usuário com senha temporária de 12 caracteres base64url', async () => {
    const payload = {
      nome: 'Prof. Ana Lima',
      email: 'ana.lima@serlabs.edu.br',
      perfil: 'DOCENTE',
      matricula: 'DOC-123',
      curso_vinculado: 'Biomedicina',
    };

    const result = await mockCreateUser(payload);
    expect(result.message).toBe('Conta criada');
    expect(result.tempPassword).toBeDefined();
    expect(result.tempPassword).toHaveLength(12);
    expect(/^[A-Za-z0-9_-]{12}$/.test(result.tempPassword)).toBe(true);
    expect(result.data.email).toBe('ana.lima@serlabs.edu.br');

    const list = await mockListUsers();
    const created = list.data.find((u) => u.email === 'ana.lima@serlabs.edu.br');
    expect(created).toBeDefined();
    expect(created.ativo).toBe(true);
    expect(created.curso_vinculado).toBe('Biomedicina');
    expect(created.setor).toBeNull();
    expect(created.turno).toBeNull();
    expect(created.area_id).toBeNull();
  });

  it('mockCreateUser monta payload isolado por perfil (Docente, Técnico e Coordenação)', async () => {
    // Técnico
    await mockCreateUser({
      nome: 'Carlos Técnico',
      email: 'carlos.tec@serlabs.edu.br',
      perfil: 'TECNICO',
      turno: 'NOITE',
      area_id: 2,
      curso_vinculado: 'Ignorado',
      setor: 'Ignorado',
    });

    const listTec = await mockListUsers();
    const tec = listTec.data.find((u) => u.email === 'carlos.tec@serlabs.edu.br');
    expect(tec.turno).toBe('NOITE');
    expect(tec.area_id).toBe(2);
    expect(tec.curso_vinculado).toBeNull();
    expect(tec.setor).toBeNull();

    // Coordenação
    await mockCreateUser({
      nome: 'Regina Coordenação',
      email: 'regina.coord@serlabs.edu.br',
      perfil: 'COORDENACAO',
      setor: 'Secretaria',
      area_id: 1,
      curso_vinculado: 'Ignorado',
      turno: 'MANHA',
    });

    const listCoord = await mockListUsers();
    const coord = listCoord.data.find((u) => u.email === 'regina.coord@serlabs.edu.br');
    expect(coord.setor).toBe('Secretaria');
    expect(coord.area_id).toBeNull();
    expect(coord.curso_vinculado).toBeNull();
    expect(coord.turno).toBeNull();
  });

  it('mockCreateUser recusa nome com menos de 3 letras com 400', async () => {
    await expect(
      mockCreateUser({ nome: 'Ab', email: 'ab@serlabs.edu.br', perfil: 'DOCENTE' }),
    ).rejects.toMatchObject({
      message: 'Informe seu nome completo.',
      status: 400,
    });
  });

  it('mockCreateUser recusa e-mail inválido com 400', async () => {
    await expect(
      mockCreateUser({ nome: 'Nome Válido', email: 'email-invalido', perfil: 'DOCENTE' }),
    ).rejects.toMatchObject({
      message: 'Informe um e-mail válido.',
      status: 400,
    });
  });

  it('mockCreateUser recusa perfil inválido com 400', async () => {
    await expect(
      mockCreateUser({ nome: 'Fulano da Silva', email: 'f@serlabs.edu.br', perfil: 'INVALIDO' }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it('mockCreateUser recusa email ou matrícula duplicados com 409', async () => {
    await expect(
      mockCreateUser({
        nome: 'Coordenação Nova',
        email: 'coordenacao@serlabs.edu.br',
        perfil: 'COORDENACAO',
      }),
    ).rejects.toMatchObject({
      message: 'Já existe um usuário com este email ou matrícula',
      status: 409,
    });
  });

  it('mockUpdateUser atualiza nome e email de um usuário', async () => {
    const update = await mockUpdateUser(2, {
      nome: 'Prof. Diego Atualizado',
      email: 'diego.novo@serlabs.edu.br',
    });

    expect(update.data.nome).toBe('Prof. Diego Atualizado');
    expect(update.data.email).toBe('diego.novo@serlabs.edu.br');

    const user = await mockGetUser(2);
    expect(user.data.nome).toBe('Prof. Diego Atualizado');
  });

  it('mockUpdateUser recusa email em uso por outro usuário', async () => {
    await expect(
      mockUpdateUser(2, {
        nome: 'Prof. Diego',
        email: 'coordenacao@serlabs.edu.br',
      }),
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  it('mockUpdateUser retorna 404 se usuário não existe', async () => {
    await expect(
      mockUpdateUser(999, {
        nome: 'Fantasma',
        email: 'fantasma@serlabs.edu.br',
      }),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('mockDeactivateUser impede auto-desativação com 403', async () => {
    saveSession({
      token: 'jwt-fake',
      user: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
    });

    await expect(mockDeactivateUser(1)).rejects.toMatchObject({
      message: 'Você não pode desativar a própria conta',
      status: 403,
    });
  });

  it('mockDeactivateUser desativa e recusa nova desativação com 404', async () => {
    saveSession({
      token: 'jwt-fake',
      user: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
    });

    const res = await mockDeactivateUser(2);
    expect(res.message).toBe('Usuário desativado com sucesso');

    const user = await mockGetUser(2);
    expect(user.data.ativo).toBe(false);

    await expect(mockDeactivateUser(2)).rejects.toMatchObject({
      message: 'Usuário não encontrado ou já desativado',
      status: 404,
    });
  });

  it('normalizeUser converte ativo 0/1 para false/true', () => {
    expect(normalizeUser({ ativo: 1 }).ativo).toBe(true);
    expect(normalizeUser({ ativo: 0 }).ativo).toBe(false);
    expect(normalizeUser({ ativo: '1' }).ativo).toBe(true);
    expect(normalizeUser({ ativo: '0' }).ativo).toBe(false);
    expect(normalizeUser({ ativo: true }).ativo).toBe(true);
    expect(normalizeUser({ ativo: false }).ativo).toBe(false);
  });
});
