import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
}));

const { query } = await import('../../../src/config/db.js');
const auditLogModel = await import('../../../src/models/auditLogModel.js');

describe('auditLogModel', () => {
  it('cria registro na tabela audit_logs com perfil e resultado', async () => {
    query.mockResolvedValue({ insertId: 12 });

    const res = await auditLogModel.create({
      unidade_id: 1,
      usuario_id: 3,
      perfil: 'COORDENACAO',
      acao: 'CREATE_USER',
      resultado: 'SUCESSO',
      entidade: 'usuarios',
      entidade_id: 9,
      detalhes: { perfil: 'DOCENTE' },
    });

    expect(res).toEqual({ id: 12 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO audit_logs'), [
      1,
      3,
      'COORDENACAO',
      'CREATE_USER',
      'SUCESSO',
      'usuarios',
      9,
      '{"perfil":"DOCENTE"}',
    ]);
  });

  it('usa perfil null e resultado SUCESSO por padrão quando omitidos em create', async () => {
    query.mockResolvedValue({ insertId: 13 });

    await auditLogModel.create({
      acao: 'LOGIN_FAILED',
      entidade: 'autenticacao',
    });

    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO audit_logs'), [
      null,
      null,
      null,
      'LOGIN_FAILED',
      'SUCESSO',
      'autenticacao',
      null,
      null,
    ]);
  });

  it('lista logs filtrando por unidadeId ou globalmente', async () => {
    query.mockResolvedValue([{ id: 1, acao: 'CREATE_USER' }]);

    const comUnidade = await auditLogModel.findAll({ unidadeId: 2, limit: 20 });
    expect(comUnidade).toEqual([{ id: 1, acao: 'CREATE_USER' }]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE al.unidade_id = ?'), [2, 20]);

    const semUnidade = await auditLogModel.findAll({ limit: 500 });
    expect(semUnidade).toEqual([{ id: 1, acao: 'CREATE_USER' }]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('FROM audit_logs al'), [200]);
  });

  describe('findPaginated', () => {
    it('retorna vazio imediatamente quando unidadeIds é array vazio', async () => {
      const res = await auditLogModel.findPaginated({ unidadeIds: [] });
      expect(res).toEqual({ items: [], total: 0 });
      expect(query).not.toHaveBeenCalled();
    });

    it('retorna vazio quando COUNT é 0 sem rodar a consulta de linhas', async () => {
      query.mockResolvedValueOnce([{ total: 0 }]);

      const res = await auditLogModel.findPaginated({ unidadeIds: [1], page: 1, limit: 20 });
      expect(res).toEqual({ items: [], total: 0 });
      expect(query).toHaveBeenCalledTimes(1);
    });

    it('aplica filtros completos, ocultação de ADMIN, anonimização e paginação', async () => {
      query.mockResolvedValueOnce([{ total: 2 }]).mockResolvedValueOnce([
        {
          id: 10,
          unidade_id: 1,
          unidade_codigo: 'AJU',
          unidade_nome: 'Unidade Aracaju',
          usuario_id: 5,
          usuario_nome: 'Usuário Anonimizado #5',
          usuario_anonimizado_em: '2026-12-01T10:00:00.000Z',
          acao: 'UPDATE_USER',
          entidade: 'usuarios',
          entidade_id: 8,
          detalhes: '{"campos_alterados":["nome"]}',
          criado_em: '2026-12-03T12:00:00.000Z',
        },
        {
          id: 9,
          unidade_id: 2,
          unidade_codigo: 'MAO',
          unidade_nome: 'Unidade Manaus',
          usuario_id: 1,
          usuario_nome: 'Coordenação',
          usuario_anonimizado_em: null,
          acao: 'CANCEL_RESERVATION',
          entidade: 'reservas',
          entidade_id: 40,
          detalhes: { perfil_autor: 'COORDENACAO' },
          criado_em: '2026-12-02T15:00:00.000Z',
        },
      ]);

      const res = await auditLogModel.findPaginated({
        unidadeIds: [1, 2],
        deSql: '2026-12-01 00:00:00',
        ateExclusiveSql: '2026-12-04 00:00:00',
        acao: 'UPDATE_USER',
        entidade: 'usuarios',
        resultado: 'FALHA',
        usuarioId: 5,
        ocultarAdmin: true,
        page: 2,
        limit: 10,
      });

      expect(res.total).toBe(2);
      expect(res.items).toHaveLength(2);
      expect(res.items[0].usuario_nome).toBe('Usuário anonimizado');
      expect(res.items[0].detalhes).toEqual({ campos_alterados: ['nome'] });
      expect(res.items[0]).not.toHaveProperty('usuario_anonimizado_em');
      expect(res.items[1].usuario_nome).toBe('Coordenação');

      const [sql, params] = query.mock.calls[1];
      expect(sql).toContain('al.unidade_id IN (?, ?)');
      expect(sql).toContain('al.resultado = ?');
      expect(sql).toContain("al.perfil <> 'ADMIN'");
      expect(sql).toContain("u.perfil <> 'ADMIN'");
      expect(sql).toContain("alvo.perfil <> 'ADMIN'");
      expect(sql).toContain('ORDER BY al.criado_em DESC, al.id DESC');
      expect(sql).toContain('LIMIT 10 OFFSET 10');
      expect(params).toEqual([
        1,
        2,
        '2026-12-01 00:00:00',
        '2026-12-04 00:00:00',
        'UPDATE_USER',
        'usuarios',
        'FALHA',
        5,
      ]);
    });

    it('consulta todas as unidades para ADMIN sem filtro de unidade e tolera JSON malformado', async () => {
      query.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([
        {
          id: 3,
          unidade_id: null,
          unidade_codigo: null,
          unidade_nome: null,
          unidade_timezone: null,
          usuario_id: 99,
          usuario_nome: 'Admin Global',
          usuario_perfil: 'ADMIN',
          usuario_anonimizado_em: null,
          acao: 'CREATE_INSTITUICAO',
          resultado: 'SUCESSO',
          entidade: 'instituicoes',
          entidade_id: 2,
          reserva_codigo: null,
          detalhes: '{invalido',
          criado_em: '2026-12-03T10:00:00.000Z',
        },
      ]);

      const res = await auditLogModel.findPaginated({
        unidadeIds: null,
        ocultarAdmin: false,
        page: 1,
        limit: 250,
      });

      expect(res.items[0].detalhes).toBeNull();
      expect(res.items[0].usuario_nome).toBe('Admin Global');
      expect(res.items[0].usuario_perfil).toBe('ADMIN');
      expect(res.items[0].resultado).toBe('SUCESSO');
      const [sql] = query.mock.calls[1];
      expect(sql).not.toContain('al.unidade_id =');
      expect(sql).not.toContain("u.perfil <> 'ADMIN'");
      expect(sql).toContain('LIMIT 100 OFFSET 0');
    });
  });

  describe('findForExport', () => {
    it('retorna vazio imediatamente quando unidadeIds é array vazio', async () => {
      const res = await auditLogModel.findForExport({ unidadeIds: [] });
      expect(res).toEqual({ items: [], truncated: false });
      expect(query).not.toHaveBeenCalled();
    });

    it('indica truncated quando há mais registros que maxRows e expõe reserva_codigo', async () => {
      query.mockResolvedValueOnce([
        {
          id: 20,
          unidade_id: 1,
          unidade_codigo: 'AJU',
          unidade_nome: 'Aracaju',
          unidade_timezone: 'America/Maceio',
          usuario_id: 3,
          usuario_nome: 'Docente Teste',
          usuario_perfil: 'DOCENTE',
          usuario_anonimizado_em: null,
          acao: 'CANCEL_RESERVATION',
          resultado: 'SUCESSO',
          entidade: 'reservas',
          entidade_id: 42,
          reserva_codigo: 'SAU-2026-00042',
          detalhes: null,
          criado_em: '2026-12-03T05:00:00.000Z',
        },
        {
          id: 19,
          unidade_id: 1,
          unidade_codigo: 'AJU',
          unidade_nome: 'Aracaju',
          unidade_timezone: 'America/Maceio',
          usuario_id: 3,
          usuario_nome: 'Docente Teste',
          usuario_perfil: 'DOCENTE',
          usuario_anonimizado_em: null,
          acao: 'CREATE_RESERVATION',
          resultado: 'SUCESSO',
          entidade: 'reservas',
          entidade_id: 42,
          reserva_codigo: 'SAU-2026-00042',
          detalhes: null,
          criado_em: '2026-12-03T04:00:00.000Z',
        },
        {
          id: 18,
          unidade_id: 1,
          unidade_codigo: 'AJU',
          unidade_nome: 'Aracaju',
          unidade_timezone: 'America/Maceio',
          usuario_id: 3,
          usuario_nome: 'Docente Teste',
          usuario_perfil: 'DOCENTE',
          usuario_anonimizado_em: null,
          acao: 'LOGIN_SUCCESS',
          resultado: 'SUCESSO',
          entidade: 'autenticacao',
          entidade_id: 3,
          reserva_codigo: null,
          detalhes: null,
          criado_em: '2026-12-03T03:00:00.000Z',
        },
      ]);

      const res = await auditLogModel.findForExport({ unidadeIds: [1], maxRows: 2 });
      expect(res.truncated).toBe(true);
      expect(res.items).toHaveLength(2);
      expect(res.items[0].entidade_codigo).toBe('SAU-2026-00042');
      expect(res.items[0]).not.toHaveProperty('reserva_codigo');
      const [sql] = query.mock.calls[0];
      expect(sql).toContain('LIMIT 3');
    });
  });
});
