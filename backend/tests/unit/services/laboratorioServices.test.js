import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

jest.unstable_mockModule('../../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findEquipamentos: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  availability: jest.fn(),
  availabilityRules: jest.fn(),
  findLiveStatus: jest.fn(),
  countAgendamentosPeriodo: jest.fn(),
  findProfessoresFrequentes: jest.fn(),
  findHorariosMaisSolicitados: jest.fn(),
  findAgendamentosSemana: jest.fn(),
}));

const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const service = await import('../../../src/services/laboratorioServices.js');

const VALIDO = { area_id: 1, nome: 'Lab de Anatomia', capacidade: 35 };

describe('laboratorioServices', () => {
  describe('validateLaboratorio', () => {
    it('normaliza os campos: tira espaços e transforma texto vazio em null', () => {
      const result = service.validateLaboratorio({
        ...VALIDO,
        nome: '  Lab de Anatomia  ',
        localizacao: '   ',
        descricao: ' Bancadas novas ',
      });

      expect(result).toEqual({
        data: {
          area_id: 1,
          nome: 'Lab de Anatomia',
          localizacao: null,
          capacidade: 35,
          descricao: 'Bancadas novas',
        },
      });
    });

    it('na edição (exigeArea: false) aceita o corpo sem area_id', () => {
      const semArea = { nome: VALIDO.nome, capacidade: VALIDO.capacidade };

      const result = service.validateLaboratorio(semArea, { exigeArea: false });

      expect(result.error).toBeUndefined();
      expect(result.data.area_id).toBeUndefined();
    });

    it('na edição continua exigindo nome e capacidade', () => {
      expect(service.validateLaboratorio({ nome: 'Lab' }, { exigeArea: false })).toEqual({
        error: 'nome e capacidade são obrigatórios',
      });
    });

    it('na edição recusa area_id null (para manter a área, o campo deve ser omitido)', () => {
      expect(
        service.validateLaboratorio({ ...VALIDO, area_id: null }, { exigeArea: false }),
      ).toEqual({
        error: 'area_id não pode ser nulo; omita o campo para manter a área atual',
      });
    });

    it('no cadastro, area_id null continua caindo na mensagem de obrigatórios', () => {
      expect(service.validateLaboratorio({ ...VALIDO, area_id: null })).toEqual({
        error: 'nome, area_id e capacidade são obrigatórios',
      });
    });

    it('na edição ainda valida o area_id quando ele vem', () => {
      expect(service.validateLaboratorio({ ...VALIDO, area_id: 0 }, { exigeArea: false })).toEqual({
        error: 'area_id inválido',
      });
    });

    it('ignora campos que não pertencem ao laboratório', () => {
      const { data } = service.validateLaboratorio({ ...VALIDO, ativo: false, id: 99 });

      expect(data).not.toHaveProperty('ativo');
      expect(data).not.toHaveProperty('id');
    });

    it.each([
      ['sem corpo', undefined],
      ['sem nome', { area_id: 1, capacidade: 35 }],
      ['nome só com espaços', { ...VALIDO, nome: '   ' }],
      ['nome que não é texto', { ...VALIDO, nome: 123 }],
      ['sem area_id', { nome: 'Lab', capacidade: 35 }],
      ['sem capacidade', { nome: 'Lab', area_id: 1 }],
    ])('exige os obrigatórios: %s', (_caso, body) => {
      expect(service.validateLaboratorio(body)).toEqual({
        error: 'nome, area_id e capacidade são obrigatórios',
      });
    });

    it.each([
      ['nome com mais de 100 caracteres', { nome: 'a'.repeat(101) }, /nome deve ter no máximo 100/],
      ['area_id texto', { area_id: '1' }, /area_id inválido/],
      ['area_id zero', { area_id: 0 }, /area_id inválido/],
      // Coluna TINYINT UNSIGNED: acima de 255 o MySQL daria erro de faixa (500)
      ['area_id acima do TINYINT', { area_id: 256 }, /area_id inválido/],
      ['capacidade zero', { capacidade: 0 }, /capacidade deve ser/],
      ['capacidade negativa', { capacidade: -5 }, /capacidade deve ser/],
      ['capacidade decimal', { capacidade: 10.5 }, /capacidade deve ser/],
      ['capacidade texto', { capacidade: '35' }, /capacidade deve ser/],
      ['capacidade acima do SMALLINT', { capacidade: 65536 }, /capacidade deve ser/],
      ['localizacao longa', { localizacao: 'x'.repeat(121) }, /localizacao deve ter no máximo/],
      ['descricao longa', { descricao: 'x'.repeat(2001) }, /descricao deve ter no máximo 2000/],
      // Acima do TEXT do MySQL: precisa virar 400 aqui, não ER_DATA_TOO_LONG no banco
      ['descricao acima do TEXT', { descricao: 'x'.repeat(70000) }, /descricao deve ter no máximo/],
    ])('rejeita %s', (_caso, override, mensagem) => {
      const { error } = service.validateLaboratorio({ ...VALIDO, ...override });

      expect(error).toMatch(mensagem);
    });

    it('aceita area_id no limite de 255', () => {
      const { data } = service.validateLaboratorio({ ...VALIDO, area_id: 255 });

      expect(data.area_id).toBe(255);
    });

    it('aceita descricao no limite de 2000 caracteres', () => {
      const { data } = service.validateLaboratorio({ ...VALIDO, descricao: 'x'.repeat(2000) });

      expect(data.descricao).toHaveLength(2000);
    });
  });

  describe('validateTrocaDeArea', () => {
    it('aceita a mesma área do laboratório', () => {
      expect(service.validateTrocaDeArea({ area_id: 1 }, 1)).toEqual({});
    });

    it('aceita quando a área não foi enviada', () => {
      expect(service.validateTrocaDeArea({ area_id: 1 }, undefined)).toEqual({});
    });

    it('rejeita outra área', () => {
      expect(service.validateTrocaDeArea({ area_id: 1 }, 2)).toEqual({
        error: 'A área de um laboratório não pode ser alterada',
      });
    });
  });

  describe('podeVerInativos', () => {
    it.each([
      ['TECNICO', true],
      ['COORDENACAO', true],
      ['DOCENTE', false],
      [undefined, false],
    ])('%s → %s', (perfil, esperado) => {
      expect(service.podeVerInativos(perfil)).toBe(esperado);
    });
  });

  describe('parseFiltros', () => {
    it.each([
      ['sem parâmetros lista só os ativos', {}, { ativo: true }],
      ['ativo=true', { ativo: 'true' }, { ativo: true }],
      ['ativo=false', { ativo: 'false' }, { ativo: false }],
      ['ativo=todos não filtra por ativo', { ativo: 'todos' }, {}],
      ['area_id vira número', { area_id: '2' }, { area_id: 2, ativo: true }],
    ])('%s', (_caso, query, filtros) => {
      expect(service.parseFiltros(query)).toEqual({ filtros });
    });

    it('sem argumento usa o padrão', () => {
      expect(service.parseFiltros()).toEqual({ filtros: { ativo: true } });
    });

    it.each([
      ['area_id texto', { area_id: 'abc' }, 'area_id inválido'],
      ['area_id zero', { area_id: '0' }, 'area_id inválido'],
      ['ativo desconhecido', { ativo: 'sim' }, 'ativo deve ser true, false ou todos'],
    ])('rejeita %s', (_caso, query, error) => {
      expect(service.parseFiltros(query)).toEqual({ error });
    });
  });

  describe('repasse ao model', () => {
    it('createLaboratorio', async () => {
      laboratorioModel.create.mockResolvedValue('criado');
      await expect(service.createLaboratorio(VALIDO)).resolves.toBe('criado');
      expect(laboratorioModel.create).toHaveBeenCalledWith(VALIDO);
    });

    it('getLaboratorios', async () => {
      laboratorioModel.findAll.mockResolvedValue([]);
      await expect(service.getLaboratorios({ ativo: true })).resolves.toEqual([]);
      expect(laboratorioModel.findAll).toHaveBeenCalledWith({ ativo: true });
    });

    it('getLaboratorioById', async () => {
      laboratorioModel.findById.mockResolvedValue(null);
      await expect(service.getLaboratorioById(3)).resolves.toBeNull();
      expect(laboratorioModel.findById).toHaveBeenCalledWith(3);
    });

    it('getEquipamentosDoLaboratorio', async () => {
      laboratorioModel.findEquipamentos.mockResolvedValue([]);
      await expect(service.getEquipamentosDoLaboratorio(3)).resolves.toEqual([]);
      expect(laboratorioModel.findEquipamentos).toHaveBeenCalledWith(3);
    });

    it('updateLaboratorio', async () => {
      laboratorioModel.updateById.mockResolvedValue('atualizado');
      await expect(service.updateLaboratorio(3, VALIDO)).resolves.toBe('atualizado');
      expect(laboratorioModel.updateById).toHaveBeenCalledWith(3, VALIDO);
    });

    it('deactivateLaboratorio', async () => {
      laboratorioModel.deactivateById.mockResolvedValue(true);
      await expect(service.deactivateLaboratorio(3)).resolves.toBe(true);
      expect(laboratorioModel.deactivateById).toHaveBeenCalledWith(3);
    });

    it('reactivateLaboratorio reativa e devolve o laboratório atualizado', async () => {
      laboratorioModel.reactivateById.mockResolvedValue(true);
      laboratorioModel.findById.mockResolvedValue({ id: 3, ativo: true });

      await expect(service.reactivateLaboratorio(3)).resolves.toEqual({ id: 3, ativo: true });
      expect(laboratorioModel.reactivateById).toHaveBeenCalledWith(3);
      expect(laboratorioModel.findById).toHaveBeenCalledWith(3);
    });

    it('reactivateLaboratorio devolve null sem buscar quando não reativou', async () => {
      laboratorioModel.reactivateById.mockResolvedValue(false);

      await expect(service.reactivateLaboratorio(3)).resolves.toBeNull();
      expect(laboratorioModel.findById).not.toHaveBeenCalled();
    });
  });

  describe('parsePeriodoDashboard e calcularIntervaloPeriodo', () => {
    it.each([
      [undefined, { periodo: 'SEMANA' }],
      ['', { periodo: 'SEMANA' }],
      ['dia', { periodo: 'DIA' }],
      ['SEMANA', { periodo: 'SEMANA' }],
      ['mes', { periodo: 'MES' }],
    ])('parsePeriodoDashboard(%j) -> %j', (entrada, esperado) => {
      expect(service.parsePeriodoDashboard(entrada)).toEqual(esperado);
    });

    it('rejeita período inválido', () => {
      expect(service.parsePeriodoDashboard('ANO')).toEqual({
        error: 'periodo deve ser DIA, SEMANA ou MES',
      });
    });

    it('calcula intervalos de DIA, SEMANA e MES em America/Maceio', () => {
      const ref = DateTime.fromISO('2026-11-12T10:00:00', { zone: 'America/Maceio' });

      expect(service.calcularIntervaloPeriodo('DIA', ref)).toEqual({
        inicio: '2026-11-12',
        fim: '2026-11-12',
        inicioSemana: '2026-11-09',
        fimSemana: '2026-11-14',
      });

      expect(service.calcularIntervaloPeriodo('SEMANA', ref)).toEqual({
        inicio: '2026-11-09',
        fim: '2026-11-14',
        inicioSemana: '2026-11-09',
        fimSemana: '2026-11-14',
      });

      expect(service.calcularIntervaloPeriodo('MES', ref)).toEqual({
        inicio: '2026-11-01',
        fim: '2026-11-30',
        inicioSemana: '2026-11-09',
        fimSemana: '2026-11-14',
      });
    });
  });

  describe('getStatusAoVivo', () => {
    it('classifica laboratórios EM_AULA e LIVRE', async () => {
      laboratorioModel.findLiveStatus.mockResolvedValue([
        {
          laboratorio_id: 1,
          docente: 'Prof. Diego',
          disciplina: 'Banco de Dados',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          proxima_reserva: '20:15',
        },
        {
          laboratorio_id: 2,
          docente: null,
          disciplina: null,
          hora_inicio: null,
          hora_fim: null,
          proxima_reserva: null,
        },
      ]);

      await expect(service.getStatusAoVivo()).resolves.toEqual([
        {
          laboratorio_id: 1,
          situacao: 'EM_AULA',
          docente: 'Prof. Diego',
          disciplina: 'Banco de Dados',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          proxima_reserva: '20:15',
        },
        {
          laboratorio_id: 2,
          situacao: 'LIVRE',
          docente: null,
          disciplina: null,
          hora_inicio: null,
          hora_fim: null,
          proxima_reserva: null,
        },
      ]);
    });
  });

  describe('getDashboardLaboratorio', () => {
    it('retorna null quando o laboratório não existe', async () => {
      laboratorioModel.findById.mockResolvedValue(null);
      await expect(service.getDashboardLaboratorio(99, 'SEMANA')).resolves.toBeNull();
    });

    it('agrega métricas do laboratório e agendamentos da semana', async () => {
      const ref = DateTime.fromISO('2026-11-12T10:00:00', { zone: 'America/Maceio' });
      laboratorioModel.findById.mockResolvedValue({
        id: 5,
        nome: 'Anatomia 1',
        localizacao: 'Sala 701',
        area_codigo: 'SAUDE',
      });
      laboratorioModel.countAgendamentosPeriodo.mockResolvedValue(4);
      laboratorioModel.findProfessoresFrequentes.mockResolvedValue([
        { docente_id: 3, docente_nome: 'Profa. Marina', total: '3' },
      ]);
      laboratorioModel.findHorariosMaisSolicitados.mockResolvedValue([
        { hora_inicio: '18:30:00', total: '2' },
      ]);
      laboratorioModel.findAgendamentosSemana.mockResolvedValue([
        {
          reserva_id: 11,
          data: '2026-11-12',
          hora_inicio: '18:30:00',
          hora_fim: '20:10:00',
          docente_nome: 'Profa. Marina',
          disciplina: 'Anatomia',
          status: 'APROVADA',
        },
      ]);

      const result = await service.getDashboardLaboratorio(5, 'SEMANA', ref);

      expect(result).toEqual({
        laboratorio: {
          id: 5,
          nome: 'Anatomia 1',
          localizacao: 'Sala 701',
          area_codigo: 'SAUDE',
        },
        periodo: 'SEMANA',
        total_agendamentos: 4,
        professores_frequentes: [{ docente_id: 3, docente_nome: 'Profa. Marina', total: 3 }],
        horarios_mais_solicitados: [{ hora_inicio: '18:30', total: 2 }],
        agendamentos_semana: [
          {
            reserva_id: 11,
            data: '2026-11-12',
            hora_inicio: '18:30',
            hora_fim: '20:10',
            docente_nome: 'Profa. Marina',
            disciplina: 'Anatomia',
            status: 'APROVADA',
          },
        ],
      });
    });
  });
});
