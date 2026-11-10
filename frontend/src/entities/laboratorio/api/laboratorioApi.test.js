import {
  getDashboardLaboratorio,
  getLaboratorio,
  getLaboratorios,
  getStatusAoVivo,
} from './laboratorioApi.js';

describe('API mockada de laboratórios', () => {
  describe('getLaboratorios', () => {
    it('sem argumentos retorna todos os laboratórios cadastrados', async () => {
      const todos = await getLaboratorios();
      expect(todos).toHaveLength(7);
    });

    it('filtra por area_codigo: "SAUDE" trazendo apenas laboratórios de Saúde', async () => {
      const saude = await getLaboratorios({ area_codigo: 'SAUDE' });
      expect(saude.length).toBe(6);
      expect(saude.every((lab) => lab.area_codigo === 'SAUDE')).toBe(true);
    });

    it('filtra por area_codigo: "TI" trazendo apenas laboratórios de TI', async () => {
      const ti = await getLaboratorios({ area_codigo: 'TI' });
      expect(ti).toHaveLength(1);
      expect(ti[0].id).toBe(1);
      expect(ti[0].area_codigo).toBe('TI');
    });

    it('todos os laboratórios possuem foto_url null para fallback ao ícone da área', async () => {
      const labs = await getLaboratorios();
      expect(labs.every((lab) => lab.foto_url === null)).toBe(true);
    });
  });

  describe('getLaboratorio', () => {
    it('detalhes do laboratório: traz descrição, localização, capacidade e equipamentos', async () => {
      const lab = await getLaboratorio(1);

      expect(lab.id).toBe(1);
      expect(lab.nome).toBe('Informática LAB 01');
      expect(lab.localizacao).toBe('Sala 701 · 7º andar');
      expect(lab.capacidade).toBe(50);
      expect(lab.descricao).toBeTruthy();
      expect(Array.isArray(lab.equipamentos)).toBe(true);
      expect(lab.equipamentos.length).toBeGreaterThan(0);
      expect(lab.equipamentos[0]).toHaveProperty('nome');
      expect(lab.equipamentos[0]).toHaveProperty('quantidade');
      expect(lab.equipamentos[0]).toHaveProperty('estado');
    });

    it('funciona com id passado como string numérica "2"', async () => {
      const lab = await getLaboratorio('2');
      expect(lab.id).toBe(2);
      expect(lab.nome).toBe('Anatomia 1');
      expect(lab.area_codigo).toBe('SAUDE');
      expect(lab.capacidade).toBe(35);
      expect(lab.descricao).toBe(
        'Laboratório dedicado ao estudo de anatomia humana com peças e modelos anatômicos.',
      );
      expect(lab.equipamentos.some((e) => e.nome.includes('Mesa de Dissecação em Aço Inox'))).toBe(
        true,
      );
    });

    it('laboratório inexistente retorna 404', async () => {
      await expect(getLaboratorio(999)).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado',
      });
    });

    it('rejeita com 400 se o id for inválido (objeto, string não numérica, <= 0 ou nulo)', async () => {
      await expect(getLaboratorio({ id: 1 })).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getLaboratorio('abc')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getLaboratorio(0)).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getLaboratorio(-5)).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getLaboratorio(null)).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getLaboratorio(undefined)).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
    });
  });

  describe('Painel ao vivo e Dashboard', () => {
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
});
