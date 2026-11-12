import { isoDateFromToday } from '@/shared/lib/date.js';
import {
  cancelarReserva,
  criarReserva,
  downloadPap,
  enviarFeedback,
  finalizarAula,
  getHistorico,
  getMinhasReservas,
  getReserva,
  getReservasPendentes,
  iniciarAula,
  resetMockReservas,
} from './reservaApi.js';

jest.mock('@/shared/config/env.js', () => ({
  env: { useMocks: true, dev: true },
}));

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
            horarios: [
              {
                data: '2026-11-20',
                hora_inicio: '14:00',
                hora_fim: '15:40',
                grupo: 1,
                qtd_alunos: 35,
              },
            ],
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

    it('em Saúde com anexo de PAP em arquivo, envia multipart/form-data com pap_arquivo e horarios JSON string', async () => {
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
      const body = chamadas[0][1].body;
      expect(body instanceof FormData).toBe(true);
      expect(body.get('pap_arquivo')).toBe(fakeFile);
      expect(body.get('pap_codigo')).toBe('procedimento_pratico_semiologi'.slice(0, 30));
      expect(body.get('curso')).toBe('Enfermagem');
      expect(body.get('disciplina')).toBe('Semiologia');
      expect(body.get('qtd_alunos')).toBe('30');
      const horariosParsed = JSON.parse(body.get('horarios'));
      expect(horariosParsed).toEqual([
        {
          data: '2026-11-20',
          hora_inicio: '14:00',
          hora_fim: '15:40',
          grupo: 1,
          qtd_alunos: 30,
        },
      ]);
      // Não define Content-Type manual para que o boundary seja automático
      expect(chamadas[0][1].headers['Content-Type']).toBeUndefined();
    });

    it('em Saúde com múltiplos grupos, envia todos os grupos em horarios com grupo e qtd_alunos (W10)', async () => {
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
            {
              data: '2026-11-20',
              hora_inicio: '08:00',
              hora_fim: '09:40',
              grupo: 1,
              qtd_alunos: 35,
            },
            {
              data: '2026-11-20',
              hora_inicio: '09:45',
              hora_fim: '11:25',
              grupo: 2,
              qtd_alunos: 35,
            },
          ],
        },
        { useMocks: false },
      );

      const chamadas = globalThis.fetch.mock.calls;
      const bodyEnviado = JSON.parse(chamadas[0][1].body);
      expect(bodyEnviado.horarios).toEqual([
        { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '09:40', grupo: 1, qtd_alunos: 35 },
        { data: '2026-11-20', hora_inicio: '09:45', hora_fim: '11:25', grupo: 2, qtd_alunos: 35 },
      ]);
    });

    it('permite envio de grupos com horários alternativos escolhidos pelo docente (W10)', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 889 } }),
      });

      await criarReserva(
        {
          laboratorio: { id: 4, area_codigo: 'SAUDE' },
          area: AREA_SAUDE_REAL,
          turma: { ...TURMA_REAL, qtd_alunos: 70 },
          pap_codigo: 'PAP-01',
          horarios: [
            {
              data: '2026-11-20',
              hora_inicio: '08:00',
              hora_fim: '09:40',
              grupo: 1,
              qtd_alunos: 35,
            },
            {
              data: '2026-11-20',
              hora_inicio: '13:00',
              hora_fim: '14:40',
              grupo: 2,
              qtd_alunos: 35,
            },
          ],
        },
        { useMocks: false },
      );

      const chamadas = globalThis.fetch.mock.calls;
      const bodyEnviado = JSON.parse(chamadas[0][1].body);
      expect(bodyEnviado.horarios).toHaveLength(2);
      expect(bodyEnviado.horarios[1].hora_inicio).toBe('13:00');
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

  describe('Ações de aula e feedback (Modo Mock vs Modo Real)', () => {
    it('iniciarAula e finalizarAula funcionam em modo mock', async () => {
      const resInicio = await iniciarAula(101, { useMocks: true });
      expect(resInicio.situacao_aula).toBe('EM_ANDAMENTO');

      const resFim = await finalizarAula(101, { useMocks: true });
      expect(resFim.situacao_aula).toBe('FINALIZADA');
    });

    it('enviarFeedback valida nota e registra com sucesso em modo mock', async () => {
      await expect(
        enviarFeedback({ reservaId: 101, nota: 0 }, { useMocks: true }),
      ).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/entre 1 e 5/i),
      });

      const res = await enviarFeedback(
        { reservaId: 101, nota: 5, comentario: 'Ótimo lab' },
        { useMocks: true },
      );
      expect(res.id).toBe(101);
      expect(res.nota).toBe(5);
    });

    it('em modo real (useMocks: false), iniciarAula, finalizarAula e enviarFeedback chamam a API real', async () => {
      globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            message: 'Aula iniciada com sucesso.',
            data: { bloco_id: 101, situacao_aula: 'EM_ANDAMENTO' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            message: 'Aula finalizada com sucesso.',
            data: { bloco_id: 101, situacao_aula: 'FINALIZADA' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: async () => ({
            message: 'Feedback registrado com sucesso.',
            data: { id: 1, reserva_bloco_id: 101, nota: 4, comentario: 'Muito bom' },
          }),
        });

      const inicio = await iniciarAula(101, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reserva-blocos/101/inicio'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(inicio.situacao_aula).toBe('EM_ANDAMENTO');

      const fim = await finalizarAula(101, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reserva-blocos/101/fim'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(fim.situacao_aula).toBe('FINALIZADA');

      const feedback = await enviarFeedback(
        { reservaBlocoId: 101, nota: 4, comentario: 'Muito bom' },
        { useMocks: false },
      );
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/feedbacks'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            reserva_bloco_id: 101,
            nota: 4,
            comentario: 'Muito bom',
          }),
        }),
      );
      expect(feedback.id).toBe(1);
    });
  });

  describe('Consultas e cancelamento de reservas no modo real (useMocks: false)', () => {
    beforeEach(() => {
      jest.restoreAllMocks();
    });

    it('getMinhasReservas busca em /api/reservations/mine?periodo=proximas', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 1,
              bloco_id: 10,
              data: '2026-11-20',
              hora_inicio: '08:00',
              hora_fim: '09:40',
              laboratorio_id: 2,
              laboratorio_nome: 'Lab 2',
              area: 'TI',
            },
          ],
        }),
      });

      const res = await getMinhasReservas(2, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/mine?periodo=proximas'),
        expect.any(Object),
      );
      expect(res[0].laboratorio.nome).toBe('Lab 2');
    });

    it('getHistorico busca em /api/reservations/mine?periodo=historico', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [],
        }),
      });

      await getHistorico(2, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/mine?periodo=historico'),
        expect.any(Object),
      );
    });

    it('getReserva busca em /api/reservations/:id', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            id: 42,
            laboratorio_id: 3,
            laboratorio_nome: 'Anatomia',
            area: 'SAUDE',
          },
        }),
      });

      const res = await getReserva(42, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/42'),
        expect.any(Object),
      );
      expect(res.laboratorio.nome).toBe('Anatomia');
    });

    it('cancelarReserva dispara PATCH em /api/reservations/:id/cancel', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: { message: 'Reserva cancelada com sucesso' },
        }),
      });

      await cancelarReserva(42, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/42/cancel'),
        expect.objectContaining({ method: 'PATCH' }),
      );
    });

    it('downloadPap busca em /api/reservations/:id/pap e dispara download', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        blob: async () => new Blob(['pdf-data']),
      });
      const appendSpy = jest.spyOn(document.body, 'appendChild');
      const originalCreateObjectURL = window.URL.createObjectURL;
      const originalRevokeObjectURL = window.URL.revokeObjectURL;
      window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
      window.URL.revokeObjectURL = jest.fn();

      try {
        const sucesso = await downloadPap(42, 'teste.pdf', { useMocks: false });
        expect(sucesso).toBe(true);
        expect(globalThis.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/reservations/42/pap'),
          expect.any(Object),
        );
        expect(appendSpy).toHaveBeenCalled();
      } finally {
        window.URL.createObjectURL = originalCreateObjectURL;
        window.URL.revokeObjectURL = originalRevokeObjectURL;
      }
    });
  });
});
