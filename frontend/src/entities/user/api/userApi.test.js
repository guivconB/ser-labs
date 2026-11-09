import { del, get, post, put } from '@/shared/api';
import {
  USERS_ENDPOINT,
  createUser,
  deactivateUser,
  getUser,
  listUsers,
  updateUser,
} from './userApi.js';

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

  it('listUsers chama get /api/users', async () => {
    const mockData = { data: [{ id: 1, nome: 'Ana' }] };
    get.mockResolvedValue(mockData);

    const result = await listUsers();

    expect(get).toHaveBeenCalledWith(USERS_ENDPOINT);
    expect(result).toEqual(mockData);
  });

  it('getUser chama get /api/users/:id', async () => {
    const mockData = { data: { id: 10, nome: 'João' } };
    get.mockResolvedValue(mockData);

    const result = await getUser(10);

    expect(get).toHaveBeenCalledWith(`${USERS_ENDPOINT}/10`);
    expect(result).toEqual(mockData);
  });

  it('createUser chama post /api/users normalizando email e area_id', async () => {
    const mockData = { message: 'Conta criada', tempPassword: '123' };
    post.mockResolvedValue(mockData);

    const result = await createUser({
      nome: ' Carlos Alberto ',
      email: ' Carlos@SERLABS.edu.br ',
      perfil: 'TECNICO',
      area_id: '2',
      turno: 'NOITE',
      matricula: ' TEC-100 ',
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

  it('updateUser chama put /api/users/:id apenas com nome e email', async () => {
    const mockData = { message: 'Atualizado' };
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
    expect(result).toEqual(mockData);
  });

  it('deactivateUser chama del /api/users/:id', async () => {
    const mockData = { message: 'Desativado' };
    del.mockResolvedValue(mockData);

    const result = await deactivateUser(5);

    expect(del).toHaveBeenCalledWith(`${USERS_ENDPOINT}/5`);
    expect(result).toEqual(mockData);
  });
});
