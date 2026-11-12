import { ApiError } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { MOCK_LABORATORIOS } from './laboratorios.mock.js';
import {
  atualizarLaboratorio,
  criarLaboratorio,
  desativarLaboratorio,
  getDashboardLaboratorio,
  getLaboratorio,
  getLaboratorios,
  getStatusAoVivo,
  reativarLaboratorio,
} from './laboratorioApi.js';

const LAB = {
  id: 7,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Anatomia 1',
  localizacao: 'Bloco B',
  capacidade: 35,
  descricao: null,
  ativo: true,
};

function respostaOk(corpo, status = 200) {
  return { ok: true, status, json: async () => corpo };
}

function respostaErro(status, mensagem) {
  return { ok: false, status, json: async () => ({ error: mensagem }) };
}

describe('API de laboratórios (backend real)', () => {
  const fetchOriginal = window.fetch;

  beforeEach(() => {
    window.fetch = jest.fn();
  });

  afterAll(() => {
    window.fetch = fetchOriginal;
  });

  function chamada() {
    const [url, opcoes] = window.fetch.mock.calls[0];
    return { url, opcoes };
  }

  describe('getLaboratorios', () => {
    it('sem filtros chama GET /api/laboratorios e devolve a lista de data', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: [LAB] }));

      const lista = await getLaboratorios();

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios');
      expect(opcoes.method).toBe('GET');
      expect(lista).toEqual([LAB]);
    });

    it('envia area_id e ativo na query', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: [] }));

      await getLaboratorios({ area_id: 2, ativo: false });

      expect(chamada().url).toBe('/api/laboratorios?area_id=2&ativo=false');
    });

    it('aceita ativo "todos" e ignora filtros vazios', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: [] }));

      await getLaboratorios({ area_id: undefined, ativo: 'todos' });

      expect(chamada().url).toBe('/api/laboratorios?ativo=todos');
    });

    it('devolve lista vazia se data não for um array', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: null }));

      expect(await getLaboratorios()).toEqual([]);
    });

    it('repassa o erro 403 do backend como ApiError', async () => {
      window.fetch.mockResolvedValue(
        respostaErro(403, 'Somente Técnico e Coordenação podem listar laboratórios inativos'),
      );

      await expect(getLaboratorios({ ativo: false })).rejects.toMatchObject({
        status: 403,
        message: 'Somente Técnico e Coordenação podem listar laboratórios inativos',
      });
    });

    it('avisa quando não consegue conectar ao servidor', async () => {
      window.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(getLaboratorios()).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe('getLaboratorio', () => {
    it('chama GET /api/laboratorios/:id e devolve data', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: LAB }));

      const lab = await getLaboratorio('7');

      expect(chamada().url).toBe('/api/laboratorios/7');
      expect(lab).toEqual(LAB);
    });

    it('repassa o 404', async () => {
      window.fetch.mockResolvedValue(respostaErro(404, 'Laboratório não encontrado'));

      await expect(getLaboratorio(99)).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado',
      });
    });
  });

  describe('criarLaboratorio', () => {
    it('chama POST /api/laboratorios com area_id, nome, capacidade, local e descrição', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: LAB }, 201));

      const criado = await criarLaboratorio({
        area_id: 1,
        nome: 'Anatomia 1',
        capacidade: 35,
        localizacao: 'Bloco B',
        descricao: 'Peças anatômicas',
      });

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios');
      expect(opcoes.method).toBe('POST');
      expect(opcoes.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(opcoes.body)).toEqual({
        area_id: 1,
        nome: 'Anatomia 1',
        capacidade: 35,
        localizacao: 'Bloco B',
        descricao: 'Peças anatômicas',
      });
      expect(criado).toEqual(LAB);
    });

    it('repassa o 409 de nome duplicado', async () => {
      window.fetch.mockResolvedValue(
        respostaErro(409, 'Já existe um laboratório com este nome nesta área'),
      );

      await expect(
        criarLaboratorio({ area_id: 1, nome: 'Anatomia 1', capacidade: 35 }),
      ).rejects.toMatchObject({
        status: 409,
        message: 'Já existe um laboratório com este nome nesta área',
      });
    });

    it('repassa o 400 de validação', async () => {
      window.fetch.mockResolvedValue(respostaErro(400, 'nome deve ter no máximo 100 caracteres'));

      await expect(
        criarLaboratorio({ area_id: 1, nome: 'x', capacidade: 35 }),
      ).rejects.toMatchObject({ status: 400, message: 'nome deve ter no máximo 100 caracteres' });
    });
  });

  describe('atualizarLaboratorio', () => {
    it('chama PUT /api/laboratorios/:id sem enviar a área', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: LAB }));

      await atualizarLaboratorio(7, {
        area_id: 1,
        nome: 'Anatomia 2',
        capacidade: 40,
        localizacao: '',
        descricao: 'Nova',
      });

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios/7');
      expect(opcoes.method).toBe('PUT');
      expect(JSON.parse(opcoes.body)).toEqual({
        nome: 'Anatomia 2',
        capacidade: 40,
        localizacao: '',
        descricao: 'Nova',
      });
    });

    it('repassa o 409 de nome duplicado', async () => {
      window.fetch.mockResolvedValue(
        respostaErro(409, 'Já existe um laboratório com este nome nesta área'),
      );

      await expect(atualizarLaboratorio(7, { nome: 'a', capacidade: 1 })).rejects.toMatchObject({
        status: 409,
      });
    });
  });

  describe('desativarLaboratorio e reativarLaboratorio', () => {
    it('desativar chama DELETE /api/laboratorios/:id', async () => {
      window.fetch.mockResolvedValue(respostaOk({ message: 'Laboratório desativado com sucesso' }));

      await desativarLaboratorio(7);

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios/7');
      expect(opcoes.method).toBe('DELETE');
      expect(opcoes.body).toBeUndefined();
    });

    it('desativar repassa o 404 de "já desativado"', async () => {
      window.fetch.mockResolvedValue(
        respostaErro(404, 'Laboratório não encontrado ou já desativado'),
      );

      await expect(desativarLaboratorio(7)).rejects.toMatchObject({ status: 404 });
    });

    it('reativar chama PATCH /api/laboratorios/:id/reativar e devolve o laboratório', async () => {
      window.fetch.mockResolvedValue(respostaOk({ data: { ...LAB, ativo: true } }));

      const lab = await reativarLaboratorio(7);

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios/7/reativar');
      expect(opcoes.method).toBe('PATCH');
      expect(opcoes.body).toBeUndefined();
      expect(lab.ativo).toBe(true);
    });

    it('reativar repassa o 403 de quem não é Coordenação', async () => {
      window.fetch.mockResolvedValue(respostaErro(403, 'Acesso negado'));

      await expect(reativarLaboratorio(7)).rejects.toMatchObject({ status: 403 });
    });
  });

  describe('getStatusAoVivo', () => {
    it('busca laboratórios ativos e status ao vivo em paralelo e vincula o status por laboratorio_id', async () => {
      const labAtivo = { ...LAB, id: 7 };
      const labSemStatus = { ...LAB, id: 8, nome: 'Informática LAB 01' };
      const statusLab7 = {
        laboratorio_id: 7,
        situacao: 'EM_AULA',
        docente: 'Prof. Diego',
        disciplina: 'Anatomia Humana',
        hora_inicio: '18:30',
        hora_fim: '20:10',
        proxima_reserva: '20:15',
      };

      window.fetch
        .mockResolvedValueOnce(respostaOk({ data: [labAtivo, labSemStatus] }))
        .mockResolvedValueOnce(respostaOk({ data: [statusLab7] }));

      const resultado = await getStatusAoVivo();

      expect(window.fetch).toHaveBeenCalledTimes(2);
      expect(window.fetch.mock.calls[0][0]).toBe('/api/laboratorios?ativo=true');
      expect(window.fetch.mock.calls[1][0]).toBe('/api/laboratorios/status-ao-vivo');
      expect(resultado).toEqual([
        { ...labAtivo, status: statusLab7 },
        { ...labSemStatus, status: { situacao: 'LIVRE' } },
      ]);
    });
  });

  describe('getDashboardLaboratorio', () => {
    it('chama GET /api/laboratorios/:id/dashboard?periodo=... e devolve os dados', async () => {
      const payload = {
        laboratorio: { id: 7, nome: 'Anatomia 1', localizacao: 'Bloco B', area_codigo: 'SAUDE' },
        periodo: 'MES',
        total_agendamentos: 14,
        professores_frequentes: [{ docente_id: 2, docente_nome: 'Prof. Diego', total: 8 }],
        horarios_mais_solicitados: [{ hora_inicio: '18:30', total: 6 }],
        agendamentos_semana: [],
      };
      window.fetch.mockResolvedValue(respostaOk({ data: payload }));

      const dashboard = await getDashboardLaboratorio(7, 'MES');

      const { url, opcoes } = chamada();
      expect(url).toBe('/api/laboratorios/7/dashboard?periodo=MES');
      expect(opcoes.method).toBe('GET');
      expect(dashboard).toEqual(payload);
    });

    it('usa SEMANA como período padrão quando omitido', async () => {
      window.fetch.mockResolvedValue(respostaOk({ laboratorio: { id: 7 }, total_agendamentos: 3 }));

      await getDashboardLaboratorio(7);

      expect(chamada().url).toBe('/api/laboratorios/7/dashboard?periodo=SEMANA');
    });
  });
});

describe('Painel ao vivo e Dashboard (modo mock)', () => {
  beforeEach(() => {
    env.useMocks = true;
  });

  afterEach(() => {
    env.useMocks = false;
  });

  it('painel ao vivo: todo laboratório vem com a situação atual', async () => {
    const aoVivo = await getStatusAoVivo();

    expect(aoVivo).toHaveLength(MOCK_LABORATORIOS.length);
    expect(
      aoVivo.every((lab) => ['EM_AULA', 'LIVRE', 'EM_MANUTENCAO'].includes(lab.status.situacao)),
    ).toBe(true);
  });

  it('dashboard: devolve os números do período e os agendamentos da semana', async () => {
    const dashboard = await getDashboardLaboratorio(1, 'SEMANA');

    expect(dashboard.laboratorio.id).toBe(1);
    expect(dashboard.total_agendamentos).toBeGreaterThan(0);
    expect(dashboard.professores_frequentes[0].total).toBeGreaterThanOrEqual(
      dashboard.professores_frequentes[1].total,
    );
    expect(dashboard.agendamentos_semana.length).toBeGreaterThan(0);
  });

  it('dashboard: o mês tem mais agendamentos que o dia', async () => {
    const [dia, mes] = await Promise.all([
      getDashboardLaboratorio(1, 'DIA'),
      getDashboardLaboratorio(1, 'MES'),
    ]);

    expect(mes.total_agendamentos).toBeGreaterThan(dia.total_agendamentos);
  });

  it('dashboard: laboratório que não existe dá erro 404', async () => {
    await expect(getDashboardLaboratorio(999)).rejects.toMatchObject({ status: 404 });
  });
});
