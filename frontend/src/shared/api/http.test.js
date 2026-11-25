import { clearSession, saveSession } from '@/shared/lib';
import { getToken } from '@/shared/lib';
import { ApiError, del, get, getBlob, patch, post, put, SESSION_EXPIRED_EVENT } from './http.js';

describe('http client', () => {
  const originalFetch = window.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    jest.clearAllMocks();
  });

  afterAll(() => {
    window.fetch = originalFetch;
  });

  it('faz get sem body e inclui token Authorization quando autenticado', async () => {
    saveSession({ token: 'meu-token-jwt', user: { id: 1 } });
    const mockJson = { data: [{ id: 1, nome: 'Teste' }] };
    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockJson,
    });

    const result = await get('/api/users');

    expect(window.fetch).toHaveBeenCalledWith('/api/users', {
      method: 'GET',
      headers: {
        Authorization: 'Bearer meu-token-jwt',
      },
      body: undefined,
    });
    expect(result).toEqual(mockJson);
  });

  it('inclui X-Unidade-Id automaticamente quando a sessão possui unidade_id ativa', async () => {
    saveSession({
      token: 'meu-token-jwt',
      user: { id: 1, perfil: 'DOCENTE', unidade_id: 2 },
    });
    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [] }),
    });

    await get('/api/laboratorios');

    expect(window.fetch).toHaveBeenCalledWith('/api/laboratorios', {
      method: 'GET',
      headers: {
        Authorization: 'Bearer meu-token-jwt',
        'X-Unidade-Id': '2',
      },
      body: undefined,
    });
  });

  it('faz post com method, headers e body corretos', async () => {
    saveSession({ token: 'meu-token-jwt', user: { id: 1 } });
    const payload = { nome: 'Novo', email: 'novo@serlabs.edu.br', perfil: 'DOCENTE' };
    const mockResponse = { message: 'Criado', data: { id: 2 } };

    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => mockResponse,
    });

    const result = await post('/api/users', payload);

    expect(window.fetch).toHaveBeenCalledWith('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer meu-token-jwt',
      },
      body: JSON.stringify(payload),
    });
    expect(result).toEqual(mockResponse);
  });

  it('faz put com method, headers e body corretos', async () => {
    const payload = { nome: 'Nome Atualizado', email: 'atualizado@serlabs.edu.br' };
    const mockResponse = { message: 'Atualizado', data: { id: 2 } };

    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    const result = await put('/api/users/2', payload);

    expect(window.fetch).toHaveBeenCalledWith('/api/users/2', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    expect(result).toEqual(mockResponse);
  });

  it('faz patch com method PATCH, token e sem corpo quando não há body', async () => {
    saveSession({ token: 'token-patch', user: { id: 1 } });
    const mockResponse = { message: 'Reativado', data: { id: 3 } };

    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    const result = await patch('/api/laboratorios/3/reativar');

    expect(window.fetch).toHaveBeenCalledWith('/api/laboratorios/3/reativar', {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer token-patch',
      },
      body: undefined,
    });
    expect(result).toEqual(mockResponse);
  });

  it('patch com body envia JSON e converte erro HTTP em ApiError', async () => {
    window.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Laboratório não encontrado ou já ativo' }),
    });

    await expect(patch('/api/laboratorios/3/reativar', { a: 1 })).rejects.toMatchObject({
      message: 'Laboratório não encontrado ou já ativo',
      status: 404,
    });
    expect(window.fetch).toHaveBeenCalledWith(
      '/api/laboratorios/3/reativar',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ a: 1 }),
      }),
    );
  });

  it('patch com 401 e token limpa a sessão e dispara o evento de sessão expirada', async () => {
    saveSession({ token: 'token-velho', user: { id: 1 } });
    const listener = jest.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    window.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Token inválido' }),
    });

    await expect(patch('/api/laboratorios/3/reativar')).rejects.toMatchObject({ status: 401 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(getToken()).toBeNull();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it('faz del com method DELETE e cabeçalho Authorization', async () => {
    saveSession({ token: 'token-del', user: { id: 1 } });
    const mockResponse = { message: 'Desativado' };

    window.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    const result = await del('/api/users/2');

    expect(window.fetch).toHaveBeenCalledWith('/api/users/2', {
      method: 'DELETE',
      headers: {
        Authorization: 'Bearer token-del',
      },
      body: undefined,
    });
    expect(result).toEqual(mockResponse);
  });

  it('converte erro de resposta HTTP em ApiError com mensagem do backend', async () => {
    window.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: 'nome e email são obrigatórios' }),
    });

    await expect(put('/api/users/1', {})).rejects.toThrow(ApiError);
    await expect(put('/api/users/1', {})).rejects.toMatchObject({
      message: 'nome e email são obrigatórios',
      status: 400,
    });
  });

  it('converte erro de resposta HTTP sem campo error para mensagem padrão', async () => {
    window.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    });

    await expect(get('/api/users')).rejects.toMatchObject({
      message: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
      status: 500,
    });
  });

  it('converte falha de conexão (fetch reject) em ApiError com status 0', async () => {
    window.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

    await expect(get('/api/users')).rejects.toMatchObject({
      message: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.',
      status: 0,
    });
  });

  describe('401 (sessão inválida)', () => {
    const resposta401 = (error) => ({ ok: false, status: 401, json: async () => ({ error }) });

    it('em rota protegida limpa a sessão e avisa o app', async () => {
      saveSession({ token: 'token-velho', user: { id: 1 } });
      window.fetch = jest.fn().mockResolvedValue(resposta401('Token inválido ou usuário inativo'));
      const onExpired = jest.fn();
      window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

      await expect(get('/api/users')).rejects.toMatchObject({
        message: 'Token inválido ou usuário inativo',
        status: 401,
      });

      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      expect(getToken()).toBeNull();
      expect(onExpired).toHaveBeenCalledTimes(1);
    });

    it('na rota de login não mexe na sessão nem dispara o evento', async () => {
      saveSession({ token: 'token-atual', user: { id: 1 } });
      window.fetch = jest.fn().mockResolvedValue(resposta401('Email ou senha inválidos'));
      const onExpired = jest.fn();
      window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

      await expect(
        post('/api/users/login', { email: 'a@b.com', senha: 'errada' }),
      ).rejects.toMatchObject({ message: 'Email ou senha inválidos', status: 401 });

      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      expect(getToken()).toBe('token-atual');
      expect(onExpired).not.toHaveBeenCalled();
    });

    it('sem token enviado não dispara o evento de sessão expirada', async () => {
      window.fetch = jest.fn().mockResolvedValue(resposta401('Token não fornecido'));
      const onExpired = jest.fn();
      window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

      await expect(get('/api/users')).rejects.toMatchObject({ status: 401 });

      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      expect(onExpired).not.toHaveBeenCalled();
    });
  });

  describe('FormData suporte', () => {
    it('envia FormData sem definir Content-Type JSON e passa FormData diretamente no body', async () => {
      saveSession({ token: 'jwt-multipart', user: { id: 1 } });
      const formData = new FormData();
      formData.append('campo', 'valor');

      window.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      });

      await post('/api/reservations', formData);

      expect(window.fetch).toHaveBeenCalledWith('/api/reservations', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer jwt-multipart',
        },
        body: formData,
      });
    });
  });

  describe('getBlob', () => {
    it('baixa blob com cabeçalho de autenticação quando logado', async () => {
      saveSession({ token: 'jwt-pap', user: { id: 1 } });
      const mockBlob = new Blob(['conteudo'], { type: 'application/pdf' });
      window.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        blob: async () => mockBlob,
      });

      const result = await getBlob('/api/reservations/1/pap');

      expect(window.fetch).toHaveBeenCalledWith('/api/reservations/1/pap', {
        method: 'GET',
        headers: {
          Authorization: 'Bearer jwt-pap',
        },
      });
      expect(result).toBe(mockBlob);
    });

    it('lança ApiError com mensagem do erro quando status não é ok', async () => {
      window.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'PAP não encontrado' }),
      });

      await expect(getBlob('/api/reservations/99/pap')).rejects.toMatchObject({
        message: 'PAP não encontrado',
        status: 404,
      });
    });

    it('limpa sessão e avisa app em 401 com token', async () => {
      saveSession({ token: 'jwt-expirado', user: { id: 1 } });
      window.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Token inválido' }),
      });
      const onExpired = jest.fn();
      window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

      await expect(getBlob('/api/reservations/1/pap')).rejects.toMatchObject({ status: 401 });

      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      expect(getToken()).toBeNull();
      expect(onExpired).toHaveBeenCalledTimes(1);
    });

    it('converte falha de conexão no getBlob em ApiError com status 0', async () => {
      window.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      await expect(getBlob('/api/reservations/1/pap')).rejects.toMatchObject({
        message: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.',
        status: 0,
      });
    });
  });
});
