import {
  aprovarReserva,
  cancelarReserva,
  criarReserva,
  downloadPap,
  enviarFeedback,
  finalizarAula,
  getHistorico,
  getMinhasReservas,
  getReserva,
  getReservaPorCodigo,
  getReservas,
  getReservasPendentes,
  iniciarAula,
  rejeitarReserva,
} from './reservaApi.js';

const AREA_SAUDE_REAL = { id: 1, codigo: 'SAUDE', nome: 'Saúde' };
const AREA_TI_REAL = { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' };
const TURMA_REAL = {
  id: 2,
  curso: 'Enfermagem',
  disciplina: 'Semiologia e Semiotécnica',
  qtd_alunos: 35,
};

describe('reservaApi (backend real)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('criarReserva', () => {
    it('envia POST /api/reservations com payload completo e retorna o resultado', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          data: { id: 555, codigo: 'SAU-2026-00555', status: 'PENDENTE' },
        }),
      });

      const res = await criarReserva({
        laboratorio_id: 4,
        area: AREA_SAUDE_REAL,
        turma: TURMA_REAL,
        pap_codigo: 'PAP-001',
        observacao: 'Observação teste',
        horarios: [
          { data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40', grupo: 1, qtd_alunos: 35 },
        ],
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            laboratorio_id: 4,
            turma_id: 2,
            curso: 'Enfermagem',
            disciplina: 'Semiologia e Semiotécnica',
            qtd_alunos: 35,
            observacao: 'Observação teste',
            pap: { codigo: 'PAP-001' },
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
        criarReserva({
          laboratorio_id: 4,
          area: AREA_SAUDE_REAL,
          turma: TURMA_REAL,
          pap_codigo: 'PAP-1',
          horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
        }),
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

      await criarReserva({
        laboratorio_id: 4,
        area: AREA_SAUDE_REAL,
        turma: { id: 2, curso: 'Enfermagem', disciplina: 'Semiologia', qtd_alunos: 30 },
        pap: fakeFile,
        horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
      });

      const chamadas = globalThis.fetch.mock.calls;
      const body = chamadas[0][1].body;
      expect(body instanceof FormData).toBe(true);
      expect(body.get('turma_id')).toBe('2');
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
      expect(chamadas[0][1].headers['Content-Type']).toBeUndefined();
    });

    it('em Saúde com múltiplos grupos, envia todos os grupos em horarios com grupo e qtd_alunos (W10)', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 888 } }),
      });

      await criarReserva({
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
      });

      const chamadas = globalThis.fetch.mock.calls;
      const bodyEnviado = JSON.parse(chamadas[0][1].body);
      expect(bodyEnviado.horarios).toEqual([
        { data: '2026-11-20', hora_inicio: '08:00', hora_fim: '09:40', grupo: 1, qtd_alunos: 35 },
        { data: '2026-11-20', hora_inicio: '09:45', hora_fim: '11:25', grupo: 2, qtd_alunos: 35 },
      ]);
    });

    it('sem turma ou área no pedido, recusa sem chamar o backend', async () => {
      globalThis.fetch = jest.fn();

      await expect(
        criarReserva({
          laboratorio_id: 4,
          turma_id: 2,
          horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40' }],
        }),
      ).rejects.toMatchObject({ status: 400 });
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('em TI não envia PAP', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 999 } }),
      });

      await criarReserva({
        laboratorio_id: 7,
        area: AREA_TI_REAL,
        turma: TURMA_REAL,
        pap_codigo: 'IGNORADO',
        horarios: [{ data: '2026-11-20', hora_inicio: '19:00', hora_fim: '20:30' }],
      });

      const bodyEnviado = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
      expect(bodyEnviado.pap).toBeNull();
      expect(bodyEnviado.qtd_alunos).toBe(35);
    });

    it('envia reserva manual sem turma_id com turma, curso, disciplina e qtd_alunos', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ data: { id: 1000 } }),
      });

      await criarReserva({
        laboratorio_id: 7,
        area: AREA_TI_REAL,
        turma: {
          id: null,
          manual: true,
          turma: 'ADS-3B',
          curso: 'Análise e Desenvolvimento de Sistemas',
          disciplina: 'Estrutura de Dados',
          qtd_alunos: 40,
        },
        horarios: [{ data: '2026-11-20', hora_inicio: '19:00', hora_fim: '20:30' }],
      });

      const bodyEnviado = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
      expect(bodyEnviado.turma_id).toBeUndefined();
      expect(bodyEnviado.turma).toBe('ADS-3B');
      expect(bodyEnviado.curso).toBe('Análise e Desenvolvimento de Sistemas');
      expect(bodyEnviado.disciplina).toBe('Estrutura de Dados');
      expect(bodyEnviado.qtd_alunos).toBe(40);
    });
  });

  describe('Ações de aula e feedback', () => {
    it('iniciarAula, finalizarAula e enviarFeedback chamam a API real', async () => {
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

      const inicio = await iniciarAula(101);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reserva-blocos/101/inicio'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(inicio.situacao_aula).toBe('EM_ANDAMENTO');

      const fim = await finalizarAula(101);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reserva-blocos/101/fim'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(fim.situacao_aula).toBe('FINALIZADA');

      const feedback = await enviarFeedback({
        reservaBlocoId: 101,
        nota: 4,
        comentario: 'Muito bom',
      });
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

    it('enviarFeedback recusa nota fora do intervalo 1 a 5', async () => {
      await expect(enviarFeedback({ reservaBlocoId: 101, nota: 0 })).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/entre 1 e 5/i),
      });
      await expect(enviarFeedback({ reservaBlocoId: 101, nota: 6 })).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/entre 1 e 5/i),
      });
    });
  });

  describe('Consultas, aprovação, rejeição e cancelamento de reservas', () => {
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

      const res = await getMinhasReservas();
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

      await getHistorico();
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/mine?periodo=historico'),
        expect.any(Object),
      );
    });

    it('getReservas e getReservasPendentes buscam com parâmetros', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      });

      await getReservas({
        status: 'PENDENTE',
        area: 'SAUDE',
        laboratorio_id: 4,
        data: '2026-11-20',
      });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/reservations?status=PENDENTE&area=SAUDE&laboratorio_id=4&data=2026-11-20',
        ),
        expect.any(Object),
      );

      await getReservasPendentes({ area: 'TI' });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations?status=PENDENTE&area=TI'),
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

      const res = await getReserva(42);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/42'),
        expect.any(Object),
      );
      expect(res.laboratorio.nome).toBe('Anatomia');
    });

    it('getReservaPorCodigo busca em /api/reservations/codigo/:codigo e adapta a reserva', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            id: 42,
            codigo: 'SAU-2026-00042',
            laboratorio_id: 3,
            laboratorio_nome: 'Anatomia',
            area: 'SAUDE',
            horarios: [{ data: '2026-11-20', hora_inicio: '14:00', hora_fim: '15:40', grupo: 1 }],
          },
        }),
      });

      const res = await getReservaPorCodigo('  SAU-2026-00042  ');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/codigo/SAU-2026-00042'),
        expect.any(Object),
      );
      expect(res.codigo).toBe('SAU-2026-00042');
      expect(res.laboratorio.nome).toBe('Anatomia');
      expect(res.data).toBe('2026-11-20');
    });

    it('getReservaPorCodigo recusa código vazio sem chamar o backend', async () => {
      globalThis.fetch = jest.fn();

      await expect(getReservaPorCodigo('   ')).rejects.toMatchObject({ status: 400 });
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('aprovarReserva dispara PATCH em /api/reservations/:id/approve', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ message: 'Aprovada' }),
      });

      await aprovarReserva(42, 'Tudo ok');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/42/approve'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ justificativa: 'Tudo ok' }),
        }),
      );
    });

    it('rejeitarReserva dispara PATCH em /api/reservations/:id/reject', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ message: 'Rejeitada' }),
      });

      await rejeitarReserva(42, 'Falta técnico');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reservations/42/reject'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ justificativa: 'Falta técnico' }),
        }),
      );
    });

    it('cancelarReserva dispara PATCH em /api/reservations/:id/cancel', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: { message: 'Reserva cancelada com sucesso' },
        }),
      });

      await cancelarReserva(42);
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
        const sucesso = await downloadPap(42, 'teste.pdf');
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
