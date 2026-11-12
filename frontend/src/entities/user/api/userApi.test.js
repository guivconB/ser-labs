import { del, get, post, put } from '@/shared/api';
import {
  USERS_ENDPOINT,
  changeOwnPassword,
  createUser,
  deactivateUser,
  getUser,
  listUsers,
  updateUser,
} from './userApi.js';

jest.mock('@/shared/config/env.js', () => ({
  env: { useMocks: false, dev: true },
}));

jest.mock('@/shared/api', () => ({
  __esModule: true,
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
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

  it('changeOwnPassword chama put /api/users/me/password com as duas senhas', async () => {
    put.mockResolvedValue({ message: 'Senha alterada com sucesso' });

    const result = await changeOwnPassword({ senha_atual: 'temp', senha_nova: 'nova-senha-1' });

    expect(put).toHaveBeenCalledWith(`${USERS_ENDPOINT}/me/password`, {
      senha_atual: 'temp',
      senha_nova: 'nova-senha-1',
    });
    expect(result).toEqual({ message: 'Senha alterada com sucesso' });
  });
});
