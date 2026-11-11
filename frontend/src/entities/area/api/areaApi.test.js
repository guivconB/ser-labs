import { get } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { getAreaPorCodigo, getAreas, MOCK_AREAS } from '../index.js';

jest.mock('@/shared/config/env.js', () => ({ env: { useMocks: true, dev: true } }));
jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  get: jest.fn(),
}));

describe('getAreas com env.useMocks === false (backend real)', () => {
  beforeEach(() => {
    env.useMocks = false;
    get.mockReset();
  });

  afterEach(() => {
    env.useMocks = true;
  });

  it('busca GET /api/areas e devolve o conteúdo de data', async () => {
    get.mockResolvedValue({ data: MOCK_AREAS });

    await expect(getAreas()).resolves.toEqual(MOCK_AREAS);
    expect(get).toHaveBeenCalledWith('/api/areas');
  });

  it('aceita resposta já em formato de array', async () => {
    get.mockResolvedValue(MOCK_AREAS);

    await expect(getAreas()).resolves.toEqual(MOCK_AREAS);
  });

  it('propaga o erro da API', async () => {
    get.mockRejectedValue(new Error('falha'));

    await expect(getAreas()).rejects.toThrow('falha');
  });
});

describe('API mockada de áreas (env.useMocks === true)', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('retorna a lista de áreas com os parâmetros de agendamento decididos pela PO', async () => {
    const areas = await getAreas();

    expect(get).not.toHaveBeenCalled();
    expect(areas).toHaveLength(2);

    // Ambas as áreas compartilham antecedência mínima de 72 h, máxima de 15 dias e buffer de 5 min
    for (const area of areas) {
      expect(area.antecedencia_min_horas).toBe(72);
      expect(area.antecedencia_max_dias).toBe(15);
      expect(area.buffer_min).toBe(5);
      expect(area.max_datas_por_reserva).toBe(10);
    }

    // Regras específicas de Saúde: bloco de 50 min e lotação padrão de 35
    const saude = getAreaPorCodigo(areas, 'SAUDE');
    expect(saude).toBeDefined();
    expect(saude.codigo).toBe('SAUDE');
    expect(saude.nome).toBe('Saúde');
    expect(saude.duracao_bloco_min).toBe(50);
    expect(saude.lotacao_padrao).toBe(35);

    // Regras específicas de TI: sem bloco fixo e sem lotação padrão
    const ti = getAreaPorCodigo(areas, 'TI');
    expect(ti).toBeDefined();
    expect(ti.codigo).toBe('TI');
    expect(ti.nome).toBe('Tecnologia da Informação');
    expect(ti.duracao_bloco_min).toBeNull();
    expect(ti.lotacao_padrao).toBeNull();
  });
});

describe('getAreaPorCodigo', () => {
  it('encontra a área correspondente pelo código', async () => {
    const areas = await getAreas();

    const saude = getAreaPorCodigo(areas, 'SAUDE');
    expect(saude?.id).toBe(1);
    expect(saude?.nome).toBe('Saúde');

    const ti = getAreaPorCodigo(areas, 'TI');
    expect(ti?.id).toBe(2);
    expect(ti?.nome).toBe('Tecnologia da Informação');
  });

  it('retorna null para código inexistente ou lista inválida', () => {
    expect(getAreaPorCodigo([], 'SAUDE')).toBeNull();
    expect(getAreaPorCodigo(null, 'SAUDE')).toBeNull();
    expect(getAreaPorCodigo(undefined, 'SAUDE')).toBeNull();
    expect(getAreaPorCodigo([{ codigo: 'TI' }], 'SAUDE')).toBeNull();
    expect(getAreaPorCodigo([{ codigo: 'TI' }], null)).toBeNull();
    expect(getAreaPorCodigo([{ codigo: 'TI' }], '')).toBeNull();
  });
});
