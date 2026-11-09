import {
  INITIAL_MOCK_USERS,
  mockCreateUser,
  mockDeactivateUser,
  mockGetUser,
  mockListUsers,
  mockUpdateUser,
  resetMockUsers,
} from './userApi.mock.js';

describe('userApi.mock (CRUD em memória)', () => {
  beforeEach(() => {
    resetMockUsers();
  });

  it('mockListUsers retorna os usuários iniciais', async () => {
    const response = await mockListUsers();
    expect(response.message).toBe('Lista de usuários retornada com sucesso');
    expect(response.data).toHaveLength(INITIAL_MOCK_USERS.length);
    expect(response.data[0].email).toBe('coordenacao@serlabs.edu.br');
  });

  it('mockGetUser retorna o usuário pelo ID ou 404 se inexistente', async () => {
    const response = await mockGetUser(1);
    expect(response.data.id).toBe(1);
    expect(response.data.nome).toBe('Coordenação Geral');

    await expect(mockGetUser(999)).rejects.toMatchObject({
      message: 'Usuário não encontrado',
      status: 404,
    });
  });

  it('mockCreateUser adiciona novo usuário com senha temporária', async () => {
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
    expect(result.data.email).toBe('ana.lima@serlabs.edu.br');

    const list = await mockListUsers();
    const created = list.data.find((u) => u.email === 'ana.lima@serlabs.edu.br');
    expect(created).toBeDefined();
    expect(created.ativo).toBe(true);
    expect(created.curso_vinculado).toBe('Biomedicina');
  });

  it('mockCreateUser recusa dados inválidos ou perfil inexistente', async () => {
    await expect(mockCreateUser({ nome: 'Sem perfil', email: 'a@b.com' })).rejects.toMatchObject({
      status: 400,
    });

    await expect(
      mockCreateUser({ nome: 'Fulano', email: 'f@b.com', perfil: 'ADMIN_INVALIDO' }),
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

  it('mockDeactivateUser desativa e recusa nova desativação com 404', async () => {
    const res = await mockDeactivateUser(2);
    expect(res.message).toBe('Usuário desativado com sucesso');

    const user = await mockGetUser(2);
    expect(user.data.ativo).toBe(false);

    await expect(mockDeactivateUser(2)).rejects.toMatchObject({
      message: 'Usuário não encontrado ou já desativado',
      status: 404,
    });
  });
});
