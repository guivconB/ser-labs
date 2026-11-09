import { getDisponibilidadeDia, getDisponibilidadeMes } from './disponibilidadeApi.js';

describe('API mockada de disponibilidade (disponibilidadeApi.js)', () => {
  describe('getDisponibilidadeMes', () => {
    it('retorna a ocupação de todos os dias do mês com os 3 turnos', async () => {
      // Outubro de 2026 tem 31 dias
      const dias = await getDisponibilidadeMes(1, '2026-10');

      expect(dias).toHaveLength(31);
      expect(dias[0].data).toBe('2026-10-01');
      expect(dias[30].data).toBe('2026-10-31');

      for (const dia of dias) {
        expect(dia).toHaveProperty('data');
        expect(dia).toHaveProperty('turnos');
        expect(['LIVRE', 'QUASE', 'CHEIO']).toContain(dia.turnos.MANHA);
        expect(['LIVRE', 'QUASE', 'CHEIO']).toContain(dia.turnos.TARDE);
        expect(['LIVRE', 'QUASE', 'CHEIO']).toContain(dia.turnos.NOITE);
      }
    });

    it('finais de semana têm turnos totalmente livres', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');
      // 2026-10-04 foi domingo
      const domingo = dias.find((d) => d.data === '2026-10-04');
      expect(domingo).toBeDefined();
      expect(domingo.turnos.MANHA).toBe('LIVRE');
      expect(domingo.turnos.TARDE).toBe('LIVRE');
      expect(domingo.turnos.NOITE).toBe('LIVRE');
    });

    it('dias de semana refletem a grade de aulas (ex.: quarta-feira à tarde CHEIO e à noite QUASE; terça-feira à noite CHEIO)', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');
      // 2026-10-07 foi quarta-feira (Lab 1 tem 150 min à tarde e 100 min à noite)
      const quarta = dias.find((d) => d.data === '2026-10-07');
      expect(quarta.turnos.TARDE).toBe('CHEIO');
      expect(quarta.turnos.NOITE).toBe('QUASE');

      // 2026-10-06 foi terça-feira (Lab 1 tem 150 min à noite das 18:30 às 21:00)
      const terca = dias.find((d) => d.data === '2026-10-06');
      expect(terca.turnos.NOITE).toBe('CHEIO');
    });

    it('laboratório inexistente rejeita com 404', async () => {
      await expect(getDisponibilidadeMes(999, '2026-10')).rejects.toMatchObject({
        status: 404,
      });
    });

    it('formato de mês inválido rejeita com 400', async () => {
      await expect(getDisponibilidadeMes(1, 'mes-invalido')).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('getDisponibilidadeDia', () => {
    it('retorna os blocos ocupados com { inicio, fim, docente, codigo }', async () => {
      // 2026-10-05 foi segunda-feira (Lab 1 tem aula do Prof. Diego à noite)
      const blocos = await getDisponibilidadeDia(1, '2026-10-05');

      expect(blocos.length).toBeGreaterThan(0);
      const primeiro = blocos[0];
      expect(primeiro).toHaveProperty('inicio');
      expect(primeiro).toHaveProperty('fim');
      expect(primeiro).toHaveProperty('docente');
      expect(primeiro).toHaveProperty('codigo');
      expect(primeiro).toHaveProperty('hora_inicio');
      expect(primeiro).toHaveProperty('hora_fim');
      expect(primeiro.docente).toBe('Prof. Diego');
      expect(primeiro.codigo).toBe('TEC172730402');
    });

    it('retorna lista vazia em dias sem aulas (ex.: domingo)', async () => {
      const blocos = await getDisponibilidadeDia(1, '2026-10-04');
      expect(blocos).toEqual([]);
    });

    it('laboratório inexistente rejeita com 404', async () => {
      await expect(getDisponibilidadeDia(999, '2026-10-05')).rejects.toMatchObject({
        status: 404,
      });
    });

    it('formato de data inválido rejeita com 400', async () => {
      await expect(getDisponibilidadeDia(1, '2026/10/05')).rejects.toMatchObject({
        status: 400,
      });
    });
  });
});
