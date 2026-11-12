import { getDisponibilidadeDia, getDisponibilidadeMes } from './disponibilidadeApi.js';

describe('disponibilidadeApi (backend real)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('getDisponibilidadeMes', () => {
    it('busca no endpoint real com ?mes=', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { data: '2026-11-20', turnos: { MANHA: 'LIVRE', TARDE: 'LIVRE', NOITE: 'LIVRE' } },
          ],
        }),
      });

      const res = await getDisponibilidadeMes(4, '2026-11');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/laboratorios/4/disponibilidade?mes=2026-11'),
        expect.any(Object),
      );
      expect(res).toHaveLength(1);
      expect(res[0].data).toBe('2026-11-20');
    });

    it('rejeita com 400 se o id do laboratório for inválido', async () => {
      await expect(getDisponibilidadeMes(null, '2026-11')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes('invalido', '2026-11')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeMes(0, '2026-11')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
    });
  });

  describe('getDisponibilidadeDia', () => {
    it('busca no endpoint real com ?data=', async () => {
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

      const res = await getDisponibilidadeDia(4, '2026-11-20');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/laboratorios/4/disponibilidade?data=2026-11-20'),
        expect.any(Object),
      );
      expect(res[0].status).toBe('PENDENTE');
      expect(res[0].codigo).toBe('SAU-2026-00001');
    });

    it('aceita id como string numérica "4"', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      const res = await getDisponibilidadeDia('4', '2026-11-20');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/laboratorios/4/disponibilidade?data=2026-11-20'),
        expect.any(Object),
      );
      expect(res).toEqual([]);
    });

    it('rejeita com 400 se o id do laboratório for inválido', async () => {
      await expect(getDisponibilidadeDia(null, '2026-11-20')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeDia('invalido', '2026-11-20')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
      await expect(getDisponibilidadeDia(0, '2026-11-20')).rejects.toMatchObject({
        status: 400,
        message: 'ID do laboratório inválido',
      });
    });

    it('propaga erro da API em caso de 404', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Laboratório não encontrado' }),
      });

      await expect(getDisponibilidadeDia(999, '2026-11-20')).rejects.toMatchObject({
        status: 404,
      });
    });
  });
});
