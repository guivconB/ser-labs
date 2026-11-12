import {
  classificarTurno,
  getDisponibilidadeDia,
  getDisponibilidadeMes,
  STATUS_TURNO,
  TURNOS_HORARIOS,
} from './disponibilidadeApi.js';

jest.mock('@/shared/config/env.js', () => ({
  env: { useMocks: true, dev: true },
}));

describe('API mockada de disponibilidade (disponibilidadeApi.js)', () => {
  describe('Função pura classificarTurno', () => {
    it('Lab 3, terça, manhã: 100 de 310 min (<= 50% e cabe bloco) → LIVRE', () => {
      // Manhã: 07:30 às 12:40 (310 min). Aula: 08:00 às 09:40 (100 min)
      const ocupados = [{ inicio: '08:00', fim: '09:40' }];
      const status = classificarTurno(ocupados, 'MANHA');
      expect(status).toBe(STATUS_TURNO.LIVRE);
    });

    it('Lab 1, quarta, tarde: 150 de 260 min (58% > 50% e cabe bloco 13:00-13:50) → QUASE_OCUPADO', () => {
      // Tarde: 13:00 às 17:20 (260 min). Aula: 14:00 às 16:30 (150 min)
      const ocupados = [{ inicio: '14:00', fim: '16:30' }];
      const status = classificarTurno(ocupados, 'TARDE');
      expect(status).toBe(STATUS_TURNO.QUASE_OCUPADO);
    });

    it('Lab 1, terça, noite: 18:30–21:00 ocupado; 21:05–22:00 ainda cabe 50 min → QUASE_OCUPADO', () => {
      // Noite: 18:30 às 22:00 (210 min). Aula: 18:30 às 21:00 (150 min)
      const ocupados = [{ inicio: '18:30', fim: '21:00' }];
      const status = classificarTurno(ocupados, 'NOITE');
      expect(status).toBe(STATUS_TURNO.QUASE_OCUPADO);
    });

    it('Turno totalmente ocupado: não cabe nenhum bloco livre de 50 min + 5 min buffer → OCUPADO', () => {
      // Manhã inteira: 07:30 às 12:40
      const ocupadosTotal = [{ inicio: '07:30', fim: '12:40' }];
      expect(classificarTurno(ocupadosTotal, 'MANHA')).toBe(STATUS_TURNO.OCUPADO);

      // Tarde inteira: 13:00 às 17:20
      const ocupadosTarde = [{ inicio: '13:00', fim: '17:20' }];
      expect(classificarTurno(ocupadosTarde, 'TARDE')).toBe(STATUS_TURNO.OCUPADO);

      // Noite inteira: 18:30 às 22:00
      const ocupadosNoite = [{ inicio: '18:30', fim: '22:00' }];
      expect(classificarTurno(ocupadosNoite, 'NOITE')).toBe(STATUS_TURNO.OCUPADO);
    });

    it('Turno sem nenhuma reserva é classificado como LIVRE', () => {
      expect(classificarTurno([], 'MANHA')).toBe(STATUS_TURNO.LIVRE);
      expect(classificarTurno(null, 'TARDE')).toBe(STATUS_TURNO.LIVRE);
    });

    it('Aceita objeto com início e fim no parâmetro turno', () => {
      const turnoCustom = { inicio: '18:30', fim: '22:00' };
      const ocupados = [{ inicio: '18:30', fim: '21:00' }];
      expect(classificarTurno(ocupados, turnoCustom)).toBe(STATUS_TURNO.QUASE_OCUPADO);
    });

    it('TURNOS_HORARIOS define os turnos de acordo com a PO (Manhã 310, Tarde 260, Noite 210 min)', () => {
      expect(TURNOS_HORARIOS.MANHA.minutos).toBe(310);
      expect(TURNOS_HORARIOS.TARDE.minutos).toBe(260);
      expect(TURNOS_HORARIOS.NOITE.minutos).toBe(210);
    });
  });

  describe('getDisponibilidadeMes', () => {
    it('retorna a ocupação de todos os dias do mês com apenas chaves MANHA, TARDE e NOITE', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');

      expect(dias).toHaveLength(31);
      expect(dias[0].data).toBe('2026-10-01');
      expect(dias[30].data).toBe('2026-10-31');

      for (const dia of dias) {
        expect(dia).toHaveProperty('data');
        expect(dia).toHaveProperty('turnos');

        const chaves = Object.keys(dia.turnos);
        expect(chaves.sort()).toEqual(['MANHA', 'NOITE', 'TARDE']);

        // Apenas valores do contrato
        expect(['LIVRE', 'QUASE_OCUPADO', 'OCUPADO']).toContain(dia.turnos.MANHA);
        expect(['LIVRE', 'QUASE_OCUPADO', 'OCUPADO']).toContain(dia.turnos.TARDE);
        expect(['LIVRE', 'QUASE_OCUPADO', 'OCUPADO']).toContain(dia.turnos.NOITE);

        // Não contém chaves duplicadas em minúsculas
        expect(dia.turnos).not.toHaveProperty('manha');
        expect(dia.turnos).not.toHaveProperty('tarde');
        expect(dia.turnos).not.toHaveProperty('noite');
      }
    });

    it('finais de semana têm turnos totalmente LIVRE', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');
      // 2026-10-04 foi domingo
      const domingo = dias.find((d) => d.data === '2026-10-04');
      expect(domingo).toBeDefined();
      expect(domingo.turnos.MANHA).toBe('LIVRE');
      expect(domingo.turnos.TARDE).toBe('LIVRE');
      expect(domingo.turnos.NOITE).toBe('LIVRE');
    });

    it('Lab 3, terça-feira, manhã: 100 de 310 min → LIVRE', async () => {
      const dias = await getDisponibilidadeMes(3, '2026-10');
      // 2026-10-06 foi terça-feira
      const terca = dias.find((d) => d.data === '2026-10-06');
      expect(terca.turnos.MANHA).toBe('LIVRE');
    });

    it('Lab 1, quarta-feira, tarde: 150 de 260 min (58%) → QUASE_OCUPADO', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');
      // 2026-10-07 foi quarta-feira
      const quarta = dias.find((d) => d.data === '2026-10-07');
      expect(quarta.turnos.TARDE).toBe('QUASE_OCUPADO');
      expect(quarta.turnos.NOITE).toBe('LIVRE');
    });

    it('Lab 1, terça-feira, noite: 18:30–21:00 ocupado com espaço para 50 min → QUASE_OCUPADO', async () => {
      const dias = await getDisponibilidadeMes(1, '2026-10');
      // 2026-10-06 foi terça-feira
      const terca = dias.find((d) => d.data === '2026-10-06');
      expect(terca.turnos.NOITE).toBe('QUASE_OCUPADO');
    });

    it('Turno inteiro ocupado reflete como OCUPADO no calendário', async () => {
      // Lab 1 na quinta-feira à tarde (13:00 às 17:20)
      const diasLab1 = await getDisponibilidadeMes(1, '2026-10');
      const quintaLab1 = diasLab1.find((d) => d.data === '2026-10-08');
      expect(quintaLab1.turnos.TARDE).toBe('OCUPADO');

      // Lab 2 na sexta-feira de manhã (07:30 às 12:40)
      const diasLab2 = await getDisponibilidadeMes(2, '2026-10');
      const sextaLab2 = diasLab2.find((d) => d.data === '2026-10-09');
      expect(sextaLab2.turnos.MANHA).toBe('OCUPADO');
    });

    it('suporta meses com 28, 30 e 31 dias e ano bissexto com 29 dias (fevereiro/2028)', async () => {
      // Mês com 28 dias: fevereiro de 2027
      const fev28 = await getDisponibilidadeMes(1, '2027-02');
      expect(fev28).toHaveLength(28);

      // Mês bissexto com 29 dias: fevereiro de 2028
      const fevBissexto = await getDisponibilidadeMes(1, '2028-02');
      expect(fevBissexto).toHaveLength(29);
      expect(fevBissexto[28].data).toBe('2028-02-29');

      // Mês com 30 dias: novembro de 2026
      const nov30 = await getDisponibilidadeMes(1, '2026-11');
      expect(nov30).toHaveLength(30);

      // Mês com 31 dias: outubro de 2026
      const out31 = await getDisponibilidadeMes(1, '2026-10');
      expect(out31).toHaveLength(31);
    });

    it('aceita id como string numérica "1"', async () => {
      const dias = await getDisponibilidadeMes('1', '2026-10');
      expect(dias).toHaveLength(31);
    });

    it('rejeita com 400 se o id do laboratório for inválido (objeto, string não numérica, <= 0 ou nulo)', async () => {
      await expect(getDisponibilidadeMes({ id: 1 }, '2026-10')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes('abc', '2026-10')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes(0, '2026-10')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes(-5, '2026-10')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes(null, '2026-10')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
    });

    it('laboratório inexistente rejeita com 404', async () => {
      await expect(getDisponibilidadeMes(999, '2026-10')).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado',
      });
    });

    it('formato de mês inválido rejeita com 400', async () => {
      await expect(getDisponibilidadeMes(1, 'mes-invalido')).rejects.toMatchObject({
        status: 400,
      });
      await expect(getDisponibilidadeMes(1, '2026-13')).rejects.toMatchObject({
        status: 400,
      });
      await expect(getDisponibilidadeMes(1, '')).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('getDisponibilidadeDia', () => {
    it('retorna os blocos ocupados no formato estrito do contrato do plano', async () => {
      // 2026-10-05 foi segunda-feira (Lab 1 tem aula do Prof. Diego à noite)
      const blocos = await getDisponibilidadeDia(1, '2026-10-05');

      expect(blocos.length).toBeGreaterThan(0);
      const primeiro = blocos[0];

      // Formato exigido: [{ id, reserva_id, data, hora_inicio, hora_fim, grupo, docente_id, docente_nome, disciplina }]
      expect(primeiro).toHaveProperty('id');
      expect(primeiro).toHaveProperty('reserva_id');
      expect(primeiro).toHaveProperty('data', '2026-10-05');
      expect(primeiro).toHaveProperty('hora_inicio', '18:30');
      expect(primeiro).toHaveProperty('hora_fim', '20:10');
      expect(primeiro).toHaveProperty('grupo', 1);
      expect(primeiro).toHaveProperty('docente_id', 2);
      expect(primeiro).toHaveProperty('docente_nome', 'Prof. Diego');
      expect(primeiro).toHaveProperty('disciplina', 'Banco de Dados');
      expect(primeiro).toHaveProperty('codigo', 'TEC172730402');

      // Não deve ter campos duplicados desnecessários
      expect(primeiro).not.toHaveProperty('inicio');
      expect(primeiro).not.toHaveProperty('fim');
      expect(primeiro).not.toHaveProperty('docente');
    });

    it('retorna lista vazia em dias sem aulas (ex.: domingo)', async () => {
      const blocos = await getDisponibilidadeDia(1, '2026-10-04');
      expect(blocos).toEqual([]);
    });

    it('aceita id como string numérica "1"', async () => {
      const blocos = await getDisponibilidadeDia('1', '2026-10-05');
      expect(blocos.length).toBeGreaterThan(0);
    });

    it('rejeita com 400 se o id do laboratório for inválido', async () => {
      await expect(getDisponibilidadeDia({ id: 1 }, '2026-10-05')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeDia('invalido', '2026-10-05')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeDia(0, '2026-10-05')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
    });

    it('laboratório inexistente rejeita com 404', async () => {
      await expect(getDisponibilidadeDia(999, '2026-10-05')).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado',
      });
    });

    it('formato de data inválido rejeita com 400', async () => {
      await expect(getDisponibilidadeDia(1, '2026/10/05')).rejects.toMatchObject({
        status: 400,
      });
      await expect(getDisponibilidadeDia(1, 'data-invalida')).rejects.toMatchObject({
        status: 400,
      });
      await expect(getDisponibilidadeDia(1, '')).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('Modo Real (useMocks: false)', () => {
    beforeEach(() => {
      jest.restoreAllMocks();
    });

    it('getDisponibilidadeMes busca no endpoint real com ?mes=', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ data: '2026-11-20', turnos: { MANHA: 'LIVRE' } }],
        }),
      });

      const res = await getDisponibilidadeMes(4, '2026-11', { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/laboratorios/4/disponibilidade?mes=2026-11'),
        expect.any(Object),
      );
      expect(res).toHaveLength(1);
    });

    it('getDisponibilidadeDia busca no endpoint real com ?data=', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 1,
              hora_inicio: '08:00',
              hora_fim: '09:40',
              status: 'PENDENTE',
              codigo: 'SAU-2026-00001',
            },
          ],
        }),
      });

      const res = await getDisponibilidadeDia(4, '2026-11-20', { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/laboratorios/4/disponibilidade?data=2026-11-20'),
        expect.any(Object),
      );
      expect(res[0].status).toBe('PENDENTE');
      expect(res[0].codigo).toBe('SAU-2026-00001');
    });
  });
});
