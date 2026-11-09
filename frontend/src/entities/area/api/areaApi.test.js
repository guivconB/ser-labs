import { getAreas } from './areaApi.js';

describe('API mockada de áreas', () => {
  it('retorna a lista de áreas com parâmetros de agendamento', async () => {
    const areas = await getAreas();

    expect(areas).toHaveLength(2);

    const saude = areas.find((a) => a.codigo === 'SAUDE');
    expect(saude).toBeDefined();
    expect(saude.antecedencia_min_horas).toBe(72);
    expect(saude.antecedencia_max_dias).toBe(15);
    expect(saude.lotacao_padrao).toBe(35);
    expect(saude.duracao_bloco_min).toBe(50);
    expect(saude.buffer_min).toBe(5);
    expect(saude.max_datas_por_reserva).toBe(10);

    const ti = areas.find((a) => a.codigo === 'TI');
    expect(ti).toBeDefined();
    expect(ti.antecedencia_min_horas).toBe(72);
    expect(ti.antecedencia_max_dias).toBeNull();
    expect(ti.lotacao_padrao).toBeNull();
    expect(ti.duracao_bloco_min).toBeNull();
    expect(ti.buffer_min).toBe(5);
    expect(ti.max_datas_por_reserva).toBe(10);
  });
});
