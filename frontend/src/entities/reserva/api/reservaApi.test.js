import { isoDateFromToday } from '@/shared/lib/date.js';
import {
  criarReserva,
  getHistorico,
  getMinhasReservas,
  getReservasPendentes,
  resetMockReservas,
} from './reservaApi.js';

const DOCENTE_ID = 2;

describe('API mockada de reservas', () => {
  beforeEach(() => {
    resetMockReservas();
  });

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

  describe('criarReserva (Modo Mock)', () => {
    it('cria uma reserva válida em memória e a retorna imediatamente em getMinhasReservas', async () => {
      const dataFutura = isoDateFromToday(6);
      const papFile = new File(['conteudo'], 'pap.pdf', { type: 'application/pdf' });

      const antes = await getMinhasReservas(DOCENTE_ID);

      const criada = await criarReserva(
        {
          laboratorio_id: 4, // Enfermagem 1 (Saúde)
          turma_id: 2, // Enfermagem 35 alunos
          observacao: 'Bancada 2 preparada',
          pap: papFile,
          pap_codigo: 'PAP-100',
          horarios: [
            {
              data: dataFutura,
              hora_inicio: '14:00',
              hora_fim: '15:40',
              grupo: 1,
              qtd_alunos: 35,
            },
          ],
        },
        { useMocks: true },
      );

      expect(criada).toEqual({
        id: expect.any(Number),
        codigo: 'SAU-2026-00042',
        status: 'PENDENTE',
      });

      const depois = await getMinhasReservas(DOCENTE_ID);
      expect(depois).toHaveLength(antes.length + 1);
      expect(depois.some((r) => r.codigo === 'SAU-2026-00042')).toBe(true);
    });

    it('rejeita com erro 400 quando faltam dados obrigatórios (ex.: sem PAP em Saúde)', async () => {
      const dataFutura = isoDateFromToday(6);

      await expect(
        criarReserva(
          {
            laboratorio_id: 4, // Saúde
            turma_id: 2,
            observacao: '',
            pap: null,
            pap_codigo: null,
            horarios: [
              {
                data: dataFutura,
                hora_inicio: '14:00',
                hora_fim: '15:40',
                grupo: 1,
                qtd_alunos: 35,
              },
            ],
          },
          { useMocks: true },
        ),
      ).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/PAP/i),
      });
    });

    it('rejeita com erro 409 quando há conflito de horário com reserva já existente', async () => {
      const dataConflito = isoDateFromToday(5); // Na reserva mockada 104: Anatomia 2 (id 3) às 18:30–20:10
      const papFile = new File(['conteudo'], 'pap.pdf', { type: 'application/pdf' });

      await expect(
        criarReserva(
          {
            laboratorio_id: 3, // Anatomia 2
            turma_id: 2,
            observacao: '',
            pap: papFile,
            pap_codigo: '00099',
            horarios: [
              {
                data: dataConflito,
                hora_inicio: '18:30',
                hora_fim: '20:10',
                grupo: 1,
                qtd_alunos: 35,
              },
            ],
          },
          { useMocks: true },
        ),
      ).rejects.toMatchObject({
        status: 409,
        message: expect.stringMatching(/conflita/i),
      });
    });
  });

  describe('criarReserva (Modo Backend Real)', () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('envia POST /api/reservations com o payload formatado e retorna response.data', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          data: { id: 555, codigo: 'SAU-2026-00555', status: 'PENDENTE' },
        }),
      });

      const res = await criarReserva(
        {
          laboratorio_id: 4,
          turma: {
            id: 2,
            curso: 'Enfermagem',
            disciplina: 'Semiologia',
            qtd_alunos: 35,
          },
          observacao: 'Obs backend',
          pap_codigo: 'PAP-99',
          horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
        },
        { useMocks: false },
      );

      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/reservations',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            laboratorio_id: 4,
            curso: 'Enfermagem',
            disciplina: 'Semiologia',
            qtd_alunos: 35,
            observacao: 'Obs backend',
            pap: { codigo: 'PAP-99' },
            horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
          }),
        }),
      );
      expect(res).toEqual({ id: 555, codigo: 'SAU-2026-00555', status: 'PENDENTE' });
    });

    it('repassa erros 400 e 409 retornados pelo backend', async () => {
      globalThis.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({ error: 'Horário já reservado neste laboratório' }),
      });

      await expect(
        criarReserva(
          {
            laboratorio_id: 4,
            horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
          },
          { useMocks: false },
        ),
      ).rejects.toMatchObject({
        status: 409,
        message: 'Horário já reservado neste laboratório',
      });
    });

    it('trunca o código do PAP em 30 caracteres ao extrair de nome de arquivo longo', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 777 } }),
      });

      const longFilename = 'procedimento_pratico_semiologia_medica_avancada.pdf';
      const fakeFile = new File(['conteudo'], longFilename, { type: 'application/pdf' });

      await criarReserva(
        {
          laboratorio_id: 4,
          turma: { id: 2, curso: 'Enfermagem', disciplina: 'Semiologia', qtd_alunos: 30 },
          pap: fakeFile,
          horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
        },
        { useMocks: false },
      );

      const chamadas = globalThis.fetch.mock.calls;
      const bodyEnviado = JSON.parse(chamadas[0][1].body);
      expect(bodyEnviado.pap.codigo).toHaveLength(30);
      expect(bodyEnviado.pap.codigo).toBe('procedimento_pratico_semiologi'.slice(0, 30));
    });

    it('em Saúde com turma fracionada (>35 alunos), envia apenas o primeiro horário base ao backend', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 888 } }),
      });

      await criarReserva(
        {
          laboratorio: { id: 4, area_codigo: 'SAUDE' },
          turma: { id: 2, curso: 'Enfermagem', disciplina: 'Semiologia', qtd_alunos: 70 },
          pap_codigo: 'PAP-01',
          horarios: [
            { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '09:40', grupo: 1 },
            { data: '2026-11-20', hora_inicio: '09:45', hora_fim: '11:25', grupo: 2 },
          ],
        },
        { useMocks: false },
      );

      const chamadas = globalThis.fetch.mock.calls;
      const bodyEnviado = JSON.parse(chamadas[0][1].body);
      expect(bodyEnviado.horarios).toEqual([
        { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '09:40' },
      ]);
    });
  });
});
