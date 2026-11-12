import { isoDateFromToday } from '@/shared/lib/date.js';
import {
  aprovarReserva,
  cancelarReserva,
  criarReserva,
  downloadPap,
  getHistorico,
  getMinhasReservas,
  getReservasPendentes,
  rejeitarReserva,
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

  it('pendentes: todas com status PENDENTE e filtra por área', async () => {
    const pendentes = await getReservasPendentes();
    expect(pendentes.length).toBeGreaterThan(0);
    expect(pendentes.every((r) => r.status === 'PENDENTE')).toBe(true);

    const pendentesSaude = await getReservasPendentes({ area: 'SAUDE' });
    expect(pendentesSaude.length).toBeGreaterThan(0);
    expect(
      pendentesSaude.every((r) => (r.laboratorio?.area_codigo || r.area_codigo) === 'SAUDE'),
    ).toBe(true);

    const pendentesTI = await getReservasPendentes({ area: 'TI' });
    expect(pendentesTI.length).toBeGreaterThan(0);
    expect(pendentesTI.every((r) => (r.laboratorio?.area_codigo || r.area_codigo) === 'TI')).toBe(
      true,
    );
  });

  it('aprovar, rejeitar e cancelar reserva atualizam o status no modo mock', async () => {
    const pendentesAntes = await getReservasPendentes();
    const idParaAprovar = pendentesAntes[0].id;
    const idParaRejeitar = pendentesAntes[1].id;
    const idParaCancelar = pendentesAntes[2]?.id ?? 104;

    await aprovarReserva(idParaAprovar, 'Aprovado pelo técnico');
    await rejeitarReserva(idParaRejeitar, 'Horário indisponível');
    await cancelarReserva(idParaCancelar);

    const pendentesDepois = await getReservasPendentes();
    expect(pendentesDepois.some((r) => r.id === idParaAprovar)).toBe(false);
    expect(pendentesDepois.some((r) => r.id === idParaRejeitar)).toBe(false);
    expect(pendentesDepois.some((r) => r.id === idParaCancelar)).toBe(false);
  });

  it('downloadPap dispara o fluxo de download sem erros', async () => {
    const createObjectURL = jest.fn().mockReturnValue('blob:http://localhost/test');
    const revokeObjectURL = jest.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    const res = await downloadPap(104, 'pap-104.pdf');
    expect(res).toBe(true);
    expect(createObjectURL).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalled();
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
    const AREA_SAUDE_REAL = { id: 1, codigo: 'SAUDE', lotacao_padrao: 35, buffer_min: 5 };
    const AREA_TI_REAL = { id: 2, codigo: 'TI', lotacao_padrao: null, buffer_min: 5 };
    const TURMA_REAL = { id: 2, curso: 'Enfermagem', disciplina: 'Semiologia', qtd_alunos: 35 };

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
          area: AREA_SAUDE_REAL,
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
            area: AREA_SAUDE_REAL,
            turma: TURMA_REAL,
            pap_codigo: 'PAP-1',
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
          area: AREA_SAUDE_REAL,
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

    it('em Saúde com grupos na sequência sugerida, envia só o horário do grupo 1 (o backend replica)', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 888 } }),
      });

      await criarReserva(
        {
          laboratorio: { id: 4, area_codigo: 'SAUDE' },
          area: AREA_SAUDE_REAL,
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

    it('bloqueia o envio quando o Docente mudou o horário de um grupo fora da sequência', async () => {
      globalThis.fetch = jest.fn();

      await expect(
        criarReserva(
          {
            laboratorio: { id: 4, area_codigo: 'SAUDE' },
            area: AREA_SAUDE_REAL,
            turma: { ...TURMA_REAL, qtd_alunos: 70 },
            pap_codigo: 'PAP-01',
            horarios: [
              { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '09:40', grupo: 1 },
              { data: '2026-11-20', hora_inicio: '13:00', hora_fim: '14:40', grupo: 2 },
            ],
          },
          { useMocks: false },
        ),
      ).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/só aceita os grupos em sequência/i),
      });
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('não consulta mocks: sem turma ou área no pedido, recusa sem chamar o backend', async () => {
      globalThis.fetch = jest.fn();

      await expect(
        criarReserva(
          {
            laboratorio_id: 4,
            turma_id: 2,
            horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
          },
          { useMocks: false },
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('em TI não envia PAP', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 999 } }),
      });

      await criarReserva(
        {
          laboratorio_id: 7,
          area: AREA_TI_REAL,
          turma: TURMA_REAL,
          pap_codigo: 'IGNORADO',
          horarios: [{ data: '2026-11-20', hora_inicio: '19:00', hora_fim: '20:30' }],
        },
        { useMocks: false },
      );

      const bodyEnviado = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
      expect(bodyEnviado.pap).toBeNull();
      expect(bodyEnviado.qtd_alunos).toBe(35);
    });
  });
});
