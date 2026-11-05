import { getDashboardLaboratorio, getLaboratorios, getStatusAoVivo } from './laboratorioApi.js';

describe('API mockada de laboratórios', () => {
  it('painel ao vivo: todo laboratório vem com a situação atual', async () => {
    const [laboratorios, aoVivo] = await Promise.all([getLaboratorios(), getStatusAoVivo()]);

    expect(aoVivo).toHaveLength(laboratorios.length);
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
