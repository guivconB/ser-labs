import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const model = await import('../../../src/models/trocaModel.js');

function makeRow(extra = {}) {
  return {
    id: 5,
    unidade_id: 1,
    tipo: 'MUTUA',
    status: 'PENDENTE',
    mensagem: 'Posso trocar?',
    resposta: null,
    criado_em: '2026-11-24 10:00:00',
    respondido_em: null,
    solicitante_id: 2,
    solicitante_nome: 'Prof. A',
    destinatario_id: 5,
    destinatario_nome: 'Prof. B',
    laboratorio_id: 3,
    laboratorio_nome: 'Lab Redes',
    area: 'TI',
    bloco_alvo_id: 70,
    alvo_data: '2026-12-01',
    alvo_hora_inicio: '18:30',
    alvo_hora_fim: '20:10',
    alvo_reserva_codigo: 'TI-2026-00010',
    alvo_disciplina: 'Redes',
    bloco_oferecido_id: 81,
    oferecido_data: '2026-12-03',
    oferecido_hora_inicio: '07:30',
    oferecido_hora_fim: '09:10',
    oferecido_reserva_codigo: 'TI-2026-00011',
    oferecido_disciplina: 'SO',
    curso: null,
    disciplina: null,
    qtd_alunos: null,
    pap_codigo: null,
    reserva_criada_id: null,
    ...extra,
  };
}

describe('trocaModel (unit)', () => {
  let connection;

  beforeEach(() => {
    connection = {
      execute: jest.fn(),
    };
  });

  describe('toTroca', () => {
    it('retorna null quando row é falsy', () => {
      expect(model.toTroca(null)).toBeNull();
      expect(model.toTroca(undefined)).toBeNull();
    });

    it('mapeia troca MUTUA completa', () => {
      const result = model.toTroca(makeRow());
      expect(result).toEqual({
        id: 5,
        tipo: 'MUTUA',
        status: 'PENDENTE',
        mensagem: 'Posso trocar?',
        resposta: null,
        criado_em: '2026-11-24 10:00:00',
        respondido_em: null,
        solicitante: { id: 2, nome: 'Prof. A' },
        destinatario: { id: 5, nome: 'Prof. B' },
        laboratorio: { id: 3, nome: 'Lab Redes', area: 'TI' },
        bloco_alvo: {
          id: 70,
          data: '2026-12-01',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          reserva_codigo: 'TI-2026-00010',
          disciplina: 'Redes',
        },
        bloco_oferecido: {
          id: 81,
          data: '2026-12-03',
          hora_inicio: '07:30',
          hora_fim: '09:10',
          reserva_codigo: 'TI-2026-00011',
          disciplina: 'SO',
        },
        dados_cessao: null,
        reserva_criada_id: null,
      });
    });

    it('mapeia CESSAO com dados_cessao e bloco_oferecido null', () => {
      const result = model.toTroca(
        makeRow({
          tipo: 'CESSAO',
          mensagem: null,
          resposta: 'Ok',
          respondido_em: '2026-11-24 12:00:00',
          bloco_oferecido_id: null,
          oferecido_data: null,
          oferecido_hora_inicio: null,
          oferecido_hora_fim: null,
          alvo_reserva_codigo: null,
          alvo_disciplina: null,
          curso: 'Enfermagem',
          disciplina: null,
          qtd_alunos: 20,
          pap_codigo: null,
          reserva_criada_id: 99,
        }),
      );
      expect(result.bloco_oferecido).toBeNull();
      expect(result.dados_cessao).toEqual({
        curso: 'Enfermagem',
        disciplina: null,
        qtd_alunos: 20,
        pap_codigo: null,
      });
      expect(result.reserva_criada_id).toBe(99);
    });
  });

  describe('lockBloco', () => {
    it('executa FOR UPDATE OF rb, r e retorna a linha ou null', async () => {
      connection.execute.mockResolvedValueOnce([[{ id: 70 }], []]).mockResolvedValueOnce([[], []]);

      await expect(model.lockBloco(connection, 70)).resolves.toEqual({ id: 70 });
      expect(connection.execute.mock.calls[0][0]).toContain('FOR UPDATE OF rb, r');
      expect(connection.execute.mock.calls[0][1]).toEqual([70]);

      await expect(model.lockBloco(connection, 999)).resolves.toBeNull();
    });
  });

  describe('existePendenteDoSolicitante', () => {
    it('retorna true quando há registro e false quando vazio', async () => {
      connection.execute.mockResolvedValueOnce([[{ id: 1 }], []]).mockResolvedValueOnce([[], []]);

      await expect(model.existePendenteDoSolicitante(connection, 2, 70)).resolves.toBe(true);
      await expect(model.existePendenteDoSolicitante(connection, 2, 70)).resolves.toBe(false);
    });
  });

  describe('insert', () => {
    it('insere solicitação com reserva_alvo_id e retorna insertId', async () => {
      connection.execute.mockResolvedValueOnce([{ insertId: 42 }, []]);

      const id = await model.insert(connection, {
        unidade_id: 1,
        tipo: 'CESSAO',
        solicitante_id: 2,
        destinatario_id: 5,
        laboratorio_id: 3,
        reserva_alvo_id: 7,
        bloco_alvo_id: 70,
        alvo_data: '2026-12-01',
        alvo_hora_inicio: '18:30:00',
        alvo_hora_fim: '20:10:00',
        curso: 'Sistemas',
        qtd_alunos: 20,
      });

      expect(id).toBe(42);
      const [sql, params] = connection.execute.mock.calls[0];
      expect(sql).toContain('reserva_alvo_id');
      expect(params).toHaveLength(19);
      expect(params[5]).toBe(7);
      expect(params[10]).toBeNull();
    });
  });

  describe('lockById', () => {
    it('retorna a troca travada ou null', async () => {
      connection.execute.mockResolvedValueOnce([[{ id: 5 }], []]).mockResolvedValueOnce([[], []]);

      await expect(model.lockById(connection, 5)).resolves.toEqual({ id: 5 });
      expect(connection.execute.mock.calls[0][0]).toContain('FOR UPDATE');
      await expect(model.lockById(connection, 999)).resolves.toBeNull();
    });
  });

  describe('existeConflito', () => {
    it('checa conflito com e sem lista de blocos ignorados', async () => {
      connection.execute.mockResolvedValueOnce([[{ id: 88 }], []]).mockResolvedValueOnce([[], []]);

      await expect(
        model.existeConflito(connection, {
          laboratorio_id: 3,
          data: '2026-12-01',
          hora_inicio: '18:30:00',
          hora_fim: '20:10:00',
          buffer_min: 5,
          ignorar: [70, 81],
        }),
      ).resolves.toBe(true);
      expect(connection.execute.mock.calls[0][0]).toContain('AND rb.id NOT IN (?, ?)');
      expect(connection.execute.mock.calls[0][1]).toEqual([
        3,
        '2026-12-01',
        '2026-12-01',
        '20:10:00',
        5,
        '2026-12-01',
        '18:30:00',
        5,
        70,
        81,
      ]);

      await expect(
        model.existeConflito(connection, {
          laboratorio_id: 3,
          data: '2026-12-01',
          hora_inicio: '18:30:00',
          hora_fim: '20:10:00',
          buffer_min: 5,
        }),
      ).resolves.toBe(false);
      expect(connection.execute.mock.calls[1][0]).not.toContain('NOT IN');
    });
  });

  describe('moverHorario', () => {
    it('atualiza data e horários do bloco', async () => {
      connection.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      await model.moverHorario(connection, 70, {
        data: '2026-12-03',
        hora_inicio: '07:30:00',
        hora_fim: '09:10:00',
      });

      expect(connection.execute).toHaveBeenCalledWith(
        'UPDATE reserva_blocos SET data = ?, hora_inicio = ?, hora_fim = ? WHERE id = ?',
        ['2026-12-03', '07:30:00', '09:10:00', 70],
      );
    });
  });

  describe('criarReservaDaCessao', () => {
    it('cria reserva SAUDE com código SAU e PAP', async () => {
      connection.execute
        .mockResolvedValueOnce([{ insertId: 42 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []])
        .mockResolvedValueOnce([{ insertId: 1 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const res = await model.criarReservaDaCessao(
        connection,
        {
          unidade_id: 1,
          docente_id: 2,
          laboratorio_id: 3,
          area: 'SAUDE',
          curso: 'Enfermagem',
          disciplina: 'Anatomia',
          qtd_alunos: 25,
          pap_codigo: 'PAP-01',
        },
        { blocoId: 70, trocaId: 5, ano: 2026 },
      );

      expect(res).toEqual({ id: 42, codigo: 'SAU-2026-00042' });
      expect(connection.execute).toHaveBeenCalledTimes(4);
      expect(connection.execute.mock.calls[2][0]).toContain('INSERT INTO paps');
    });

    it('cria reserva TI sem PAP', async () => {
      connection.execute
        .mockResolvedValueOnce([{ insertId: 7 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const res = await model.criarReservaDaCessao(
        connection,
        {
          unidade_id: 1,
          docente_id: 2,
          laboratorio_id: 3,
          area: 'TI',
          curso: 'Sistemas',
          disciplina: null,
          qtd_alunos: 15,
          pap_codigo: null,
        },
        { blocoId: 70, trocaId: 5, ano: 2026 },
      );

      expect(res).toEqual({ id: 7, codigo: 'TI-2026-00007' });
      expect(connection.execute).toHaveBeenCalledTimes(3);
    });
  });

  describe('cancelarSeFicouSemBlocos', () => {
    it('cancela a reserva quando não restam blocos ativos', async () => {
      connection.execute
        .mockResolvedValueOnce([[{ total: 0 }], []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      await expect(model.cancelarSeFicouSemBlocos(connection, 7)).resolves.toBe(true);
      expect(connection.execute.mock.calls[0][0]).toContain('AND ativo = TRUE');
      expect(connection.execute.mock.calls[1][0]).toContain("status = 'CANCELADA'");
    });

    it('retorna false quando ainda há blocos ativos', async () => {
      connection.execute.mockResolvedValueOnce([[{ total: 2 }], []]);

      await expect(model.cancelarSeFicouSemBlocos(connection, 7)).resolves.toBe(false);
      expect(connection.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('responder', () => {
    it('atualiza status, resposta, respondido_em e reserva_criada_id', async () => {
      connection.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      await model.responder(connection, 5, 'ACEITA', 'Fechado', 99, '2026-11-24 12:00:00');
      expect(connection.execute).toHaveBeenCalledWith(
        expect.stringContaining('respondido_em = ?'),
        ['ACEITA', 'Fechado', '2026-11-24 12:00:00', 99, 5],
      );

      connection.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);
      await model.responder(connection, 5, 'RECUSADA');
      expect(connection.execute).toHaveBeenLastCalledWith(
        expect.stringContaining('respondido_em = ?'),
        ['RECUSADA', null, null, null, 5],
      );
    });
  });

  describe('cancelarPendentesDosBlocos', () => {
    it('não executa query se blocoIds estiver vazio', async () => {
      await model.cancelarPendentesDosBlocos(connection, [], 5, '2026-11-24 12:00:00');
      expect(connection.execute).not.toHaveBeenCalled();
    });

    it('cancela outros pedidos pendentes usando os mesmos blocos', async () => {
      connection.execute.mockResolvedValueOnce([{ affectedRows: 2 }, []]);

      await model.cancelarPendentesDosBlocos(connection, [70, 81], 5, '2026-11-24 12:00:00');
      expect(connection.execute).toHaveBeenCalledWith(
        expect.stringContaining('respondido_em = ?'),
        ['2026-11-24 12:00:00', 5, 70, 81, 70, 81],
      );
    });
  });

  describe('expirarVencidas', () => {
    it('expira pedidos pendentes da unidade usando agoraSql', async () => {
      query.mockResolvedValueOnce({ affectedRows: 1 });

      await model.expirarVencidas('2026-11-24 12:00:00', 2);
      const [sql, params] = query.mock.calls[0];
      expect(sql).toContain('s.respondido_em = ?');
      expect(sql).toContain('AND s.unidade_id = ?');
      expect(params).toEqual([
        '2026-11-24 12:00:00',
        2,
        '2026-11-24 12:00:00',
        '2026-11-24 12:00:00',
      ]);
    });
  });

  describe('listar e findById', () => {
    it('lista enviadas e recebidas filtrando por unidadeId', async () => {
      query.mockResolvedValueOnce([makeRow()]).mockResolvedValueOnce([makeRow({ id: 6 })]);

      const enviadas = await model.listar({ usuarioId: 2, tipo: 'enviadas', unidadeId: 1 });
      expect(query.mock.calls[0][0]).toContain('WHERE s.solicitante_id = ? AND s.unidade_id = ?');
      expect(enviadas).toHaveLength(1);

      const recebidas = await model.listar({ usuarioId: 5, tipo: 'recebidas', unidadeId: 1 });
      expect(query.mock.calls[1][0]).toContain('WHERE s.destinatario_id = ? AND s.unidade_id = ?');
      expect(recebidas[0].id).toBe(6);
    });

    it('findById retorna troca mapeada ou null', async () => {
      query.mockResolvedValueOnce([makeRow()]).mockResolvedValueOnce([]);

      await expect(model.findById(5)).resolves.toMatchObject({ id: 5, tipo: 'MUTUA' });
      await expect(model.findById(999)).resolves.toBeNull();
    });
  });
});
