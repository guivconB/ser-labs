import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/auditLogModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findPaginated: jest.fn(),
  findForExport: jest.fn(),
}));

const auditLogModel = await import('../../../src/models/auditLogModel.js');
const {
  buildAuditDiff,
  exportAuditLogsCsv,
  formatCriadoEmNaUnidade,
  getAuditRetentionPolicy,
  listAuditLogs,
  queryAuditLogs,
  recordAuditLog,
  validateAuditoriaFiltros,
} = await import('../../../src/services/auditLogService.js');

describe('auditLogService', () => {
  describe('recordAuditLog', () => {
    it('registra evento administrativo na trilha de auditoria', async () => {
      auditLogModel.create.mockResolvedValue({ id: 1 });

      const res = await recordAuditLog({
        unidadeId: 1,
        usuarioId: 2,
        perfil: 'COORDENACAO',
        acao: 'APPROVE_RESERVATION',
        entidade: 'reservas',
        entidadeId: 15,
        detalhes: { justificativa: 'Ok' },
      });

      expect(res).toEqual({ id: 1 });
      expect(auditLogModel.create).toHaveBeenCalledWith({
        unidade_id: 1,
        usuario_id: 2,
        perfil: 'COORDENACAO',
        acao: 'APPROVE_RESERVATION',
        resultado: 'SUCESSO',
        entidade: 'reservas',
        entidade_id: 15,
        detalhes: { justificativa: 'Ok' },
      });
    });

    it('normaliza resultado FALHA e fallback para SUCESSO em valores inválidos', async () => {
      auditLogModel.create.mockResolvedValue({ id: 4 });

      await recordAuditLog({
        unidadeId: 1,
        usuarioId: 2,
        perfil: 'docente',
        acao: 'LOGIN_FAILED',
        resultado: 'falha',
        entidade: 'autenticacao',
        detalhes: { motivo: 'SENHA_INCORRETA', senha: '123', ip: '127.0.0.1', user_agent: 'UA' },
      });

      expect(auditLogModel.create).toHaveBeenCalledWith({
        unidade_id: 1,
        usuario_id: 2,
        perfil: 'DOCENTE',
        acao: 'LOGIN_FAILED',
        resultado: 'FALHA',
        entidade: 'autenticacao',
        entidade_id: null,
        detalhes: { motivo: 'SENHA_INCORRETA' },
      });
    });

    it('não propaga erro se a gravação de auditoria falhar', async () => {
      auditLogModel.create.mockRejectedValue(new Error('DB indisponível'));

      await expect(
        recordAuditLog({
          unidadeId: 1,
          usuarioId: 2,
          acao: 'CREATE_USER',
          entidade: 'usuarios',
          entidadeId: 5,
        }),
      ).resolves.toBeNull();
    });

    it('ignora quando acao ou entidade não são informadas', async () => {
      await expect(recordAuditLog({ acao: '', entidade: 'usuarios' })).resolves.toBeNull();
      expect(auditLogModel.create).not.toHaveBeenCalled();
    });

    it('remove dados pessoais e sensíveis de detalhes (inclusive aninhados) antes de gravar', async () => {
      auditLogModel.create.mockResolvedValue({ id: 2 });

      await recordAuditLog({
        unidadeId: 1,
        usuarioId: 1,
        acao: 'CREATE_USER',
        entidade: 'usuarios',
        entidadeId: 20,
        detalhes: {
          perfil: 'DOCENTE',
          email: 'ana@serlabs.edu.br',
          nome: 'Ana Lima',
          matricula: 'DOC-20',
          curso_vinculado: 'Enfermagem',
          setor: 'Saúde',
          turno: 'MANHA',
          senha_atual: 'segredo',
          senha_nova: 'novo',
          token: 'abc',
          alteracoes: {
            email: { antes: 'a@b.com', depois: 'c@d.com' },
            ativo: { antes: true, depois: false },
          },
        },
      });

      expect(auditLogModel.create).toHaveBeenCalledWith({
        unidade_id: 1,
        usuario_id: 1,
        perfil: null,
        acao: 'CREATE_USER',
        resultado: 'SUCESSO',
        entidade: 'usuarios',
        entidade_id: 20,
        detalhes: {
          perfil: 'DOCENTE',
          alteracoes: { ativo: { antes: true, depois: false } },
        },
      });
    });

    it('grava detalhes como null quando só havia dados pessoais', async () => {
      auditLogModel.create.mockResolvedValue({ id: 3 });

      await recordAuditLog({
        unidadeId: 1,
        usuarioId: 1,
        acao: 'CREATE_USER',
        entidade: 'usuarios',
        entidadeId: 21,
        detalhes: { email: 'so-email@serlabs.edu.br' },
      });

      expect(auditLogModel.create).toHaveBeenCalledWith({
        unidade_id: 1,
        usuario_id: 1,
        perfil: null,
        acao: 'CREATE_USER',
        resultado: 'SUCESSO',
        entidade: 'usuarios',
        entidade_id: 21,
        detalhes: null,
      });
    });
  });

  describe('buildAuditDiff', () => {
    it('registra apenas nomes de campos alterados para campos pessoais e antes/depois para não pessoais', () => {
      const diff = buildAuditDiff(
        { nome: 'Maria', email: 'm@serlabs.edu.br', ativo: 1, timezone: 'America/Maceio' },
        { nome: 'Maria Silva', email: 'm@serlabs.edu.br', ativo: 0, timezone: 'America/Manaus' },
        {
          campos: ['nome', 'email', 'ativo', 'timezone'],
          camposComValor: ['nome', 'ativo', 'timezone'],
        },
      );

      expect(diff).toEqual({
        campos_alterados: ['nome', 'ativo', 'timezone'],
        alteracoes: {
          ativo: { antes: true, depois: false },
          timezone: { antes: 'America/Maceio', depois: 'America/Manaus' },
        },
      });
    });

    it('omite alteracoes quando nenhum campo com valor mudou e normaliza booleanos nulos', () => {
      const diff = buildAuditDiff(
        { nome: 'A', email: 'a@serlabs.edu.br', ativo: null },
        { nome: 'B', email: 'a@serlabs.edu.br', ativo: true },
        { campos: ['nome', 'email', 'ativo'], camposComValor: [] },
      );

      expect(diff).toEqual({ campos_alterados: ['nome', 'ativo'] });
      expect(buildAuditDiff(null, null)).toEqual({ campos_alterados: [] });
    });
  });

  describe('validateAuditoriaFiltros', () => {
    it('valida e normaliza filtros e aplica teto de 100 em limit', () => {
      const { error, filtros } = validateAuditoriaFiltros({
        de: '2026-12-01',
        ate: '2026-12-03',
        acao: ' update_user ',
        entidade: ' USUARIOS ',
        resultado: ' falha ',
        usuario_id: '7',
        unidade_id: '2',
        page: '3',
        limit: '500',
      });

      expect(error).toBeUndefined();
      expect(filtros).toEqual({
        de: '2026-12-01',
        ate: '2026-12-03',
        deSql: '2026-12-01 00:00:00',
        ateExclusiveSql: '2026-12-04 00:00:00',
        acao: 'UPDATE_USER',
        entidade: 'usuarios',
        resultado: 'FALHA',
        usuarioId: 7,
        unidadeId: 2,
        page: 3,
        limit: 100,
      });
    });

    it('rejeita datas inválidas, intervalo invertido, resultado e inteiros inválidos', () => {
      expect(validateAuditoriaFiltros({ de: '03/12/2026' }).error).toMatch(/AAAA-MM-DD/);
      expect(validateAuditoriaFiltros({ de: '2026-02-30' }).error).toMatch(/data inválida/i);
      expect(validateAuditoriaFiltros({ ate: 'invalido' }).error).toMatch(/AAAA-MM-DD/);
      expect(validateAuditoriaFiltros({ de: '2026-12-10', ate: '2026-12-01' }).error).toMatch(
        /não pode ser maior/i,
      );
      expect(validateAuditoriaFiltros({ resultado: 'OUTRO' }).error).toMatch(/resultado/i);
      expect(validateAuditoriaFiltros({ usuario_id: 'abc' }).error).toMatch(/usuario_id/);
      expect(validateAuditoriaFiltros({ unidade_id: '0' }).error).toMatch(/unidade_id/);
      expect(validateAuditoriaFiltros({ page: '-1' }).error).toMatch(/page/);
      expect(validateAuditoriaFiltros({ limit: '0' }).error).toMatch(/limit/);
      expect(validateAuditoriaFiltros({ acao: 'A'.repeat(61) }).error).toMatch(/60/);
      expect(validateAuditoriaFiltros({ entidade: 'e'.repeat(61) }).error).toMatch(/60/);
    });
  });

  describe('listAuditLogs, queryAuditLogs, exportAuditLogsCsv e retenção', () => {
    it('lista logs de auditoria delegando para o model', async () => {
      auditLogModel.findAll.mockResolvedValue([{ id: 1 }]);
      const logs = await listAuditLogs({ unidadeId: 1, limit: 10 });
      expect(logs).toEqual([{ id: 1 }]);
      expect(auditLogModel.findAll).toHaveBeenCalledWith({ unidadeId: 1, limit: 10 });
    });

    it('retorna paginação calculada e enriquece criado_em_local no fuso da unidade', async () => {
      auditLogModel.findPaginated.mockResolvedValue({
        items: [
          {
            id: 1,
            unidade_timezone: 'America/Manaus',
            criado_em: '2026-12-03T15:00:00.000Z',
          },
        ],
        total: 45,
      });

      const res = await queryAuditLogs({ unidadeIds: [1], page: 2, limit: 20 });
      expect(res).toEqual({
        data: [
          {
            id: 1,
            unidade_timezone: 'America/Manaus',
            criado_em: '2026-12-03T15:00:00.000Z',
            criado_em_local: '03/12/2026 11:00',
          },
        ],
        pagination: { page: 2, limit: 20, total: 45, total_pages: 3 },
      });
    });

    it('retorna total_pages 0 quando não há registros e trata datas inválidas em formatCriadoEmNaUnidade', async () => {
      auditLogModel.findPaginated.mockResolvedValue({ items: [], total: 0 });

      const res = await queryAuditLogs({ unidadeIds: [1] });
      expect(res.pagination.total_pages).toBe(0);
      expect(formatCriadoEmNaUnidade(null, 'America/Maceio')).toBeNull();
      expect(formatCriadoEmNaUnidade('invalida', 'America/Maceio')).toBe('invalida');
      expect(formatCriadoEmNaUnidade(new Date('2026-12-03T15:00:00.000Z'), 'America/Maceio')).toBe(
        '03/12/2026 12:00',
      );
      expect(formatCriadoEmNaUnidade('2026-12-03 15:00:00', 'Fuso/Invalido')).toMatch(
        /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/,
      );
    });

    it('gera CSV com BOM, separador ponto-e-vírgula e proteção contra formula injection', async () => {
      auditLogModel.findForExport.mockResolvedValue({
        items: [
          {
            id: 10,
            unidade_codigo: 'AJU',
            unidade_nome: 'Aracaju',
            unidade_timezone: 'America/Maceio',
            usuario_id: 3,
            usuario_nome: '=CMD()',
            usuario_perfil: 'DOCENTE',
            acao: 'CANCEL_RESERVATION',
            resultado: 'SUCESSO',
            entidade: 'reservas',
            entidade_id: 42,
            entidade_codigo: 'SAU-2026-00042',
            detalhes: { motivo: 'imprevisto; reagendado' },
            criado_em: '2026-12-03T05:00:00.000Z',
          },
        ],
        truncated: true,
      });

      const out = await exportAuditLogsCsv({
        unidadeIds: [1],
        de: '2026-12-01',
        ate: '2026-12-03',
        fallbackTimezone: 'America/Maceio',
      });
      expect(out.total).toBe(1);
      expect(out.truncated).toBe(true);
      expect(out.filename).toBe('historico-atividades-2026-12-01-a-2026-12-03.csv');
      expect(out.csv.startsWith('\uFEFF')).toBe(true);
      expect(out.csv).toContain(
        'DataHora;Fuso;Unidade;Usuario;Perfil;Acao;Resultado;Entidade;EntidadeId;Codigo;Detalhes',
      );
      expect(out.csv).toContain("'=CMD()");
      expect(out.csv).toContain('SAU-2026-00042');
      expect(out.csv).toContain('03/12/2026 02:00');

      auditLogModel.findForExport.mockResolvedValueOnce({
        items: [
          {
            id: 11,
            unidade_id: 2,
            unidade_codigo: null,
            unidade_nome: null,
            unidade_timezone: null,
            usuario_id: null,
            usuario_nome: null,
            usuario_perfil: null,
            acao: 'LOGIN_FAILED',
            resultado: null,
            entidade: 'autenticacao',
            entidade_id: null,
            entidade_codigo: null,
            detalhes: null,
            criado_em: '2026-12-03T05:00:00.000Z',
          },
          {
            id: 12,
            unidade_id: null,
            unidade_codigo: null,
            unidade_nome: null,
            unidade_timezone: null,
            usuario_id: null,
            usuario_nome: 'Admin',
            usuario_perfil: 'ADMIN',
            acao: 'CREATE_INSTITUICAO',
            resultado: 'SUCESSO',
            entidade: 'instituicoes',
            entidade_id: 1,
            entidade_codigo: null,
            detalhes: { codigo: 'UNI' },
            criado_em: null,
          },
        ],
        truncated: false,
      });
      const outDe = await exportAuditLogsCsv({ de: '2026-12-01' });
      expect(outDe.filename).toBe('historico-atividades-a-partir-2026-12-01.csv');
      expect(outDe.csv).toContain('#2');
      expect(outDe.csv).toContain('Global');

      auditLogModel.findForExport.mockResolvedValueOnce({ items: [], truncated: false });
      const outAte = await exportAuditLogsCsv({ ate: '2026-12-03' });
      expect(outAte.filename).toBe('historico-atividades-ate-2026-12-03.csv');
    });

    it('expõe política de retenção pendente (null) pronta para configuração futura', () => {
      expect(getAuditRetentionPolicy()).toEqual({
        retentionDays: null,
        enabled: false,
      });
    });
  });
});
