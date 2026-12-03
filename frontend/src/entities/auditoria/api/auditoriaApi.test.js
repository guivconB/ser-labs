import { get } from '@/shared/api/http.js';
import { getAuditoria } from './auditoriaApi.js';

jest.mock('@/shared/api/http.js', () => ({
  get: jest.fn(),
}));

describe('auditoriaApi.getAuditoria', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('monta a query string com filtros e paginação e normaliza resposta', async () => {
    get.mockResolvedValue({
      data: [{ id: 1, acao: 'UPDATE_USER' }],
      pagination: { page: 2, limit: 20, total: 25, total_pages: 2 },
    });

    const res = await getAuditoria({
      de: '2026-12-01',
      ate: '2026-12-03',
      acao: 'UPDATE_USER',
      entidade: 'usuarios',
      usuario_id: 5,
      unidade_id: 1,
      page: 2,
      limit: 20,
    });

    expect(get).toHaveBeenCalledWith(
      '/api/auditoria?de=2026-12-01&ate=2026-12-03&acao=UPDATE_USER&entidade=usuarios&usuario_id=5&unidade_id=1&page=2&limit=20',
    );
    expect(res).toEqual({
      data: [{ id: 1, acao: 'UPDATE_USER' }],
      pagination: { page: 2, limit: 20, total: 25, total_pages: 2 },
    });
  });

  it('usa fallback seguro quando resposta vem incompleta', async () => {
    get.mockResolvedValue({});

    const res = await getAuditoria();
    expect(get).toHaveBeenCalledWith('/api/auditoria?page=1&limit=20');
    expect(res).toEqual({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 0 },
    });
  });
});
