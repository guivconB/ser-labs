import { isoDateFromToday } from '@/shared/lib/date.js';
import { getHistorico, getMinhasReservas, getReservasPendentes } from './reservaApi.js';

const DOCENTE_ID = 2;

describe('API mockada de reservas', () => {
  it('próximas reservas: só do docente, de hoje em diante, sem canceladas, em ordem', async () => {
    const reservas = await getMinhasReservas(DOCENTE_ID);
    const hoje = isoDateFromToday(0);

    expect(reservas.length).toBeGreaterThan(0);
    expect(reservas.every((r) => r.docente_id === DOCENTE_ID && r.data >= hoje)).toBe(true);
    expect(reservas.some((r) => r.status === 'CANCELADA')).toBe(false);
    const chaves = reservas.map((r) => `${r.data} ${r.hora_inicio}`);
    expect(chaves).toEqual([...chaves].sort());
  });

  it('histórico: só reservas passadas do docente, da mais recente para a mais antiga', async () => {
    const historico = await getHistorico(DOCENTE_ID);

    expect(historico.length).toBeGreaterThan(0);
    expect(historico.every((r) => r.data < isoDateFromToday(0))).toBe(true);
    expect(historico[0].data >= historico.at(-1).data).toBe(true);
  });

  it('pendentes: todas com status PENDENTE', async () => {
    const pendentes = await getReservasPendentes();
    expect(pendentes.length).toBeGreaterThan(0);
    expect(pendentes.every((r) => r.status === 'PENDENTE')).toBe(true);
  });
});
