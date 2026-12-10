import { del, get, patch, post, put } from '@/shared/api';
import { clearSession, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import {
  USERS_ENDPOINT,
  changeOwnPassword,
  createUser,
  deactivateUser,
  getMeuPerfil,
  getUser,
  listUsers,
  reactivateUser,
  updateOwnProfile,
  updateUser,
} from './userApi.js';

jest.mock('@/shared/api', () => ({
  __esModule: true,
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  del: jest.fn(),
}));

describe('userApi (HTTP backend)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('listUsers chama get /api/users e converte ativo 0/1 para false/true', async () => {
    const mockData = {
      data: [
        { id: 1, nome: 'Ana', ativo: 1 },
        { id: 2, nome: 'Beto', ativo: 0 },
      ],
    };
    get.mockResolvedValue(mockData);

    const result = await listUsers();

    expect(get).toHaveBeenCalledWith(USERS_ENDPOINT);
    expect(result.data[0].ativo).toBe(true);
    expect(result.data[1].ativo).toBe(false);
  });

  it('getUser chama get /api/users/:id e converte ativo 0/1 para false/true', async () => {
    const mockData = { data: { id: 10, nome: 'João', ativo: 0 } };
    get.mockResolvedValue(mockData);

    const result = await getUser(10);

    expect(get).toHaveBeenCalledWith(`${USERS_ENDPOINT}/10`);
    expect(result.data.ativo).toBe(false);

    get.mockResolvedValue({ data: { id: 10, nome: 'João', ativo: 1 } });
    const resultAtivo = await getUser(10);
    expect(resultAtivo.data.ativo).toBe(true);
  });

  it('createUser monta payload de Docente com curso_vinculado e sem area_id/turno/setor', async () => {
    const mockData = { message: 'Conta criada', tempPassword: '123' };
    post.mockResolvedValue(mockData);

    const result = await createUser({
      nome: ' Prof. Mario ',
      email: ' Mario@SERLABS.edu.br ',
      perfil: 'DOCENTE',
      curso_vinculado: ' Matemática ',
      matricula: ' DOC-101 ',
      area_id: '1',
      turno: 'MANHA',
      setor: 'Coordenação',
    });

    expect(post).toHaveBeenCalledWith(USERS_ENDPOINT, {
      nome: 'Prof. Mario',
      email: 'mario@serlabs.edu.br',
      perfil: 'DOCENTE',
      matricula: 'DOC-101',
      curso_vinculado: 'Matemática',
      setor: null,
      turno: null,
      area_id: null,
    });
    expect(result).toEqual(mockData);
  });

  it('createUser monta payload de Técnico com turno e area_id (sem curso_vinculado/setor)', async () => {
    const mockData = { message: 'Conta criada', tempPassword: '123' };
    post.mockResolvedValue(mockData);

    const result = await createUser({
      nome: ' Carlos Alberto ',
      email: ' Carlos@SERLABS.edu.br ',
      perfil: 'TECNICO',
      area_id: '2',
      turno: 'NOITE',
      matricula: ' TEC-100 ',
      curso_vinculado: 'Informática',
      setor: 'LabTI',
    });

    expect(post).toHaveBeenCalledWith(USERS_ENDPOINT, {
      nome: 'Carlos Alberto',
      email: 'carlos@serlabs.edu.br',
      perfil: 'TECNICO',
      area_id: 2,
      turno: 'NOITE',
      matricula: 'TEC-100',
      curso_vinculado: null,
      setor: null,
    });
    expect(result).toEqual(mockData);
  });

  it('createUser monta payload de Coordenação com setor e area_id opcional (sem curso_vinculado/turno)', async () => {
    const mockData = { message: 'Conta criada', tempPassword: '123' };
    post.mockResolvedValue(mockData);

    const result = await createUser({
      nome: ' Fernanda Coord ',
      email: ' Fernanda@SERLABS.edu.br ',
      perfil: 'COORDENACAO',
      setor: ' Gabinete ',
      area_id: '1',
      curso_vinculado: 'História',
      turno: 'TARDE',
    });

    expect(post).toHaveBeenCalledWith(USERS_ENDPOINT, {
      nome: 'Fernanda Coord',
      email: 'fernanda@serlabs.edu.br',
      perfil: 'COORDENACAO',
      matricula: null,
      curso_vinculado: null,
      setor: 'Gabinete',
      turno: null,
      area_id: null,
    });
    expect(result).toEqual(mockData);
  });

  it('updateUser chama put /api/users/:id apenas com nome e email normalizados', async () => {
    const mockData = {
      message: 'Atualizado',
      data: { id: 5, nome: 'Novo Nome', email: 'novo@serlabs.edu.br', ativo: 1 },
    };
    put.mockResolvedValue(mockData);

    const result = await updateUser(5, {
      nome: ' Novo Nome ',
      email: ' Novo@Serlabs.Edu.Br ',
      perfil: 'COORDENACAO', // não deve ser enviado no PUT
    });

    expect(put).toHaveBeenCalledWith(`${USERS_ENDPOINT}/5`, {
      nome: 'Novo Nome',
      email: 'novo@serlabs.edu.br',
    });
    expect(result.data.ativo).toBe(true);
  });

  it('deactivateUser chama del /api/users/:id', async () => {
    const mockData = { message: 'Desativado' };
    del.mockResolvedValue(mockData);

    const result = await deactivateUser(5);

    expect(del).toHaveBeenCalledWith(`${USERS_ENDPOINT}/5`);
    expect(result).toEqual(mockData);
  });

  it('reactivateUser chama patch /api/users/:id/reativar e normaliza ativo', async () => {
    const mockData = {
      message: 'Usuário reativado com sucesso',
      data: { id: 5, nome: 'Marcos', ativo: 1 },
    };
    patch.mockResolvedValue(mockData);

    const result = await reactivateUser(5);

    expect(patch).toHaveBeenCalledWith(`${USERS_ENDPOINT}/5/reativar`);
    expect(result.data.ativo).toBe(true);
  });

  it('changeOwnPassword chama put /api/users/me/password com as duas senhas', async () => {
    put.mockResolvedValue({ message: 'Senha alterada com sucesso' });

    const result = await changeOwnPassword({ senha_atual: 'temp', senha_nova: 'nova-senha-1' });

    expect(put).toHaveBeenCalledWith(`${USERS_ENDPOINT}/me/password`, {
      senha_atual: 'temp',
      senha_nova: 'nova-senha-1',
    });
    expect(result).toEqual({ message: 'Senha alterada com sucesso' });
  });

  it('changeOwnPassword não manda o campo nova_senha (o backend espera senha_nova)', async () => {
    put.mockResolvedValue({});

    await changeOwnPassword({ senha_atual: 'a', senha_nova: 'b' });

    expect(Object.keys(put.mock.calls[0][1]).sort()).toEqual(['senha_atual', 'senha_nova']);
  });

  it('changeOwnPassword repassa o erro 400 do backend sem engolir nem trocar a mensagem', async () => {
    const erro = Object.assign(new Error('Senha atual incorreta'), { status: 400 });
    put.mockRejectedValue(erro);

    await expect(changeOwnPassword({ senha_atual: 'x', senha_nova: 'nova-senha-1' })).rejects.toBe(
      erro,
    );
  });

  describe('updateOwnProfile', () => {
    it('chama put /api/users/me apenas com campos permitidos normalizados e normaliza ativo', async () => {
      put.mockResolvedValue({
        message: 'Perfil atualizado com sucesso',
        data: {
          id: 2,
          nome: 'Prof. Diego Silva',
          email: 'diego@serlabs.edu.br',
          matricula: 'DOC-999',
          curso_vinculado: 'Medicina',
          ativo: 1,
        },
      });

      const result = await updateOwnProfile({
        nome: ' Prof. Diego Silva ',
        matricula: ' DOC-999 ',
        curso_vinculado: ' Medicina ',
        email: 'hack@serlabs.edu.br',
        perfil: 'ADMIN',
      });

      expect(put).toHaveBeenCalledWith(`${USERS_ENDPOINT}/me`, {
        nome: 'Prof. Diego Silva',
        matricula: 'DOC-999',
        curso_vinculado: 'Medicina',
      });
      expect(result.data.ativo).toBe(true);
      expect(result.data.nome).toBe('Prof. Diego Silva');
    });

    it('converte strings vazias opcionais em null ao limpar matricula, setor e turno', async () => {
      put.mockResolvedValue({
        message: 'Perfil atualizado com sucesso',
        data: { id: 3, nome: 'Carla', matricula: null, setor: null, turno: null, ativo: 1 },
      });

      await updateOwnProfile({
        nome: 'Carla',
        matricula: '   ',
        setor: '',
        turno: '',
      });

      expect(put).toHaveBeenCalledWith(`${USERS_ENDPOINT}/me`, {
        nome: 'Carla',
        matricula: null,
        setor: null,
        turno: null,
      });
    });

    it('repassa erro de validação (400/409) do backend sem engolir', async () => {
      const erro = Object.assign(new Error('Matrícula já está em uso por outro usuário'), {
        status: 409,
      });
      put.mockRejectedValue(erro);

      await expect(updateOwnProfile({ matricula: 'DUP-1' })).rejects.toBe(erro);
    });
  });

  describe('getMeuPerfil', () => {
    beforeEach(() => {
      clearSession();
    });

    it('chama get /api/users/:id com o id da sessão e devolve só os dados do usuário', async () => {
      saveSession({
        token: makeToken({ id: 7, perfil: 'TECNICO' }),
        user: { id: 7, nome: 'Carla', perfil: 'TECNICO' },
      });
      get.mockResolvedValue({
        message: 'Usuário encontrado com sucesso',
        data: { id: 7, nome: 'Carla', turno: 'MANHA', area_id: 2, ativo: true },
      });

      const perfil = await getMeuPerfil();

      expect(get).toHaveBeenCalledTimes(1);
      expect(get).toHaveBeenCalledWith(`${USERS_ENDPOINT}/7`);
      expect(perfil).toEqual({ id: 7, nome: 'Carla', turno: 'MANHA', area_id: 2, ativo: true });
    });

    it('usa o id do token quando o usuário guardado não traz id', async () => {
      saveSession({ token: makeToken({ id: 9, perfil: 'DOCENTE' }), user: { perfil: 'DOCENTE' } });
      get.mockResolvedValue({ data: { id: 9, ativo: 1 } });

      await getMeuPerfil();

      expect(get).toHaveBeenCalledWith(`${USERS_ENDPOINT}/9`);
    });

    it('sem sessão, falha com mensagem clara e não chama o backend', async () => {
      await expect(getMeuPerfil()).rejects.toThrow(/sessão/i);
      expect(get).not.toHaveBeenCalled();
    });

    it('repassa o erro do backend (403, 404, rede)', async () => {
      saveSession({ token: makeToken({ id: 7, perfil: 'DOCENTE' }), user: { id: 7 } });
      const erro = Object.assign(new Error('Usuário não encontrado'), { status: 404 });
      get.mockRejectedValue(erro);

      await expect(getMeuPerfil()).rejects.toBe(erro);
    });
  });
});
