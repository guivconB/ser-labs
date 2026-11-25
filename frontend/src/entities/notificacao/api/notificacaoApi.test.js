import { get, patch } from '@/shared/api';
import {
  getNotificacoes,
  marcarNotificacaoComoLida,
  marcarTodasNotificacoesComoLidas,
} from './notificacaoApi.js';

jest.mock('@/shared/api', () => ({
  get: jest.fn(),
  patch: jest.fn(),
}));

describe('notificacaoApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getNotificacoes busca lista e contagem de não lidas', async () => {
    get.mockResolvedValueOnce({
      data: {
        notificacoes: [{ id: 1, titulo: 'Aprovada', lida: false }],
        nao_lidas: 1,
      },
    });

    const result = await getNotificacoes(20);
    expect(get).toHaveBeenCalledWith('/api/notificacoes?limit=20');
    expect(result).toEqual({
      notificacoes: [{ id: 1, titulo: 'Aprovada', lida: false }],
      nao_lidas: 1,
    });
  });

  it('marcarNotificacaoComoLida chama PATCH /api/notificacoes/:id', async () => {
    patch.mockResolvedValueOnce({ data: { id: 5, lida: true } });
    const result = await marcarNotificacaoComoLida(5);
    expect(patch).toHaveBeenCalledWith('/api/notificacoes/5');
    expect(result).toEqual({ id: 5, lida: true });
  });

  it('marcarTodasNotificacoesComoLidas chama PATCH /api/notificacoes/marcar-todas-lidas', async () => {
    patch.mockResolvedValueOnce({ data: { atualizadas: 3 } });
    const result = await marcarTodasNotificacoesComoLidas();
    expect(patch).toHaveBeenCalledWith('/api/notificacoes/marcar-todas-lidas');
    expect(result).toEqual({ atualizadas: 3 });
  });
});
