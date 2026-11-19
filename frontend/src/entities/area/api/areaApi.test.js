import { get } from '@/shared/api';
import { getAreaPorCodigo, getAreas } from '../index.js';

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  get: jest.fn(),
}));

const FIXTURE_AREAS = [
  {
    id: 1,
    codigo: 'SAUDE',
    nome: 'Saúde',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: 15,
    duracao_bloco_min: 50,
    buffer_min: 5,
    lotacao_padrao: 35,
    max_datas_por_reserva: 10,
  },
  {
    id: 2,
    codigo: 'TI',
    nome: 'Tecnologia da Informação',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: 15,
    duracao_bloco_min: null,
    buffer_min: 5,
    lotacao_padrao: null,
    max_datas_por_reserva: 10,
  },
];

describe('getAreas (backend real)', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('busca GET /api/areas e devolve o conteúdo de data', async () => {
    get.mockResolvedValue({ data: FIXTURE_AREAS });

    await expect(getAreas()).resolves.toEqual(FIXTURE_AREAS);
    expect(get).toHaveBeenCalledWith('/api/areas');
  });

  it('aceita resposta já em formato de array', async () => {
    get.mockResolvedValue(FIXTURE_AREAS);

    await expect(getAreas()).resolves.toEqual(FIXTURE_AREAS);
  });

  it('propaga o erro da API', async () => {
    get.mockRejectedValue(new Error('falha'));

    await expect(getAreas()).rejects.toThrow('falha');
  });
});

describe('getAreaPorCodigo', () => {
  it('encontra a área correspondente pelo código', () => {
    const saude = getAreaPorCodigo(FIXTURE_AREAS, 'SAUDE');
    expect(saude?.id).toBe(1);
    expect(saude?.nome).toBe('Saúde');

    const ti = getAreaPorCodigo(FIXTURE_AREAS, 'TI');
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
