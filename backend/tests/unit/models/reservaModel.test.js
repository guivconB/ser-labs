import { jest } from '@jest/globals';

const connection = {
  beginTransaction: jest.fn(),
  execute: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};
const pool = { getConnection: jest.fn() };
const query = jest.fn();

jest.unstable_mockModule('../../../src/config/db.js', () => ({ default: pool, query }));
const reservaModel = await import('../../../src/models/reservaModel.js');

const reserva = {
  docente_id: 7,
  laboratorio_id: 3,
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  qtd_alunos: 30,
  observacao: null,
  pap_codigo: 'PAP-7',
  blocos: [
    {
      data: '2030-06-10',
      hora_inicio: '23:58:00',
      hora_fim: '23:59:00',
      grupo: 1,
      qtd_alunos: 30,
      buffer_min: 5,
    },
  ],
};

function readyConnection(capacidade = 35) {
  pool.getConnection.mockResolvedValue(connection);
  connection.beginTransaction.mockResolvedValue(undefined);
  connection.commit.mockResolvedValue(undefined);
  connection.rollback.mockResolvedValue(undefined);
  connection.release.mockImplementation(() => {});
  connection.execute
    .mockResolvedValueOnce([[{ id: reserva.laboratorio_id, capacidade }], []])
    .mockResolvedValueOnce([[], []])
    .mockResolvedValueOnce([{ insertId: 90 }, []])
    .mockResolvedValueOnce([{ affectedRows: 1 }, []])
    .mockResolvedValueOnce([{ affectedRows: 1 }, []]);
}

describe('reservaModel.create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('trava o laboratório, valida intervalo como datetime e grava tudo na mesma transação', async () => {
    readyConnection();

    await expect(reservaModel.create(reserva)).resolves.toBe(90);

    expect(connection.execute.mock.calls[0][0]).toMatch(
      /capacidade FROM laboratorios .* FOR UPDATE/,
    );
    const [sqlConflito, parametros] = connection.execute.mock.calls[1];
    expect(sqlConflito).toMatch(
      /b\.data BETWEEN DATE_SUB\(\?, INTERVAL 1 DAY\) AND DATE_ADD\(\?, INTERVAL 1 DAY\)/,
    );
    expect(sqlConflito).toMatch(/TIMESTAMP\(\?, \?\)/);
    expect(sqlConflito).toMatch(/DATE_SUB\(TIMESTAMP\(\?, \?\), INTERVAL \? MINUTE\)/);
    expect(sqlConflito).toMatch(/DATE_ADD\(TIMESTAMP\(\?, \?\), INTERVAL \? MINUTE\)/);
    expect(sqlConflito).not.toMatch(/TIME_SUB|TIME_ADD/);
    expect(parametros).toEqual([
      3,
      '2030-06-10',
      '2030-06-10',
      '2030-06-10',
      '23:58:00',
      5,
      '2030-06-10',
      '23:59:00',
      5,
    ]);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('rejeita a capacidade alterada dentro do lock e desfaz a transação antes de gravar', async () => {
    pool.getConnection.mockResolvedValue(connection);
    connection.beginTransaction.mockResolvedValue(undefined);
    connection.execute.mockResolvedValueOnce([[{ id: 3, capacidade: 20 }], []]);

    await expect(reservaModel.create(reserva)).rejects.toMatchObject({
      code: 'LABORATORIO_CAPACIDADE_ALTERADA',
    });

    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('aborta e faz rollback quando há conflito, incluindo o buffer', async () => {
    pool.getConnection.mockResolvedValue(connection);
    connection.beginTransaction.mockResolvedValue(undefined);
    connection.execute
      .mockResolvedValueOnce([[{ id: 3, capacidade: 35 }], []])
      .mockResolvedValueOnce([[{ id: 88 }], []]);

    await expect(reservaModel.create(reserva)).rejects.toMatchObject({
      code: 'HORARIO_INDISPONIVEL',
    });

    expect(connection.execute).toHaveBeenCalledTimes(2);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('aborta e libera o lock quando o laboratório não existe ou está inativo', async () => {
    pool.getConnection.mockResolvedValue(connection);
    connection.beginTransaction.mockResolvedValue(undefined);
    connection.execute.mockResolvedValueOnce([[], []]);

    await expect(reservaModel.create(reserva)).rejects.toMatchObject({
      code: 'LABORATORIO_INDISPONIVEL',
    });

    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});

describe('reservaModel.findForTeacher', () => {
  it('separa histórico e próximas reservas por data e hora no banco', async () => {
    query.mockResolvedValue([]);
    await reservaModel.findForTeacher(7, 'historico');
    expect(query.mock.calls.at(-1)[0]).toMatch(/TIMESTAMP\(b\.data, b\.hora_fim\) < NOW\(\)/);
    await reservaModel.findForTeacher(7, 'proximas');
    expect(query.mock.calls.at(-1)[0]).toMatch(/TIMESTAMP\(b\.data, b\.hora_fim\) >= NOW\(\)/);
  });

  it('representa laboratórios inativos como desativados, não em manutenção', async () => {
    query.mockResolvedValue([]);
    await reservaModel.findLive();
    expect(query.mock.calls.at(-1)[0]).toMatch(/WHEN l\.ativo = 0 THEN 'DESATIVADO'/);
    expect(query.mock.calls.at(-1)[0]).not.toMatch(/EM_MANUTENCAO/);
  });

  it('busca somente solicitações pendentes ordenadas por data e horário', async () => {
    const rows = [{ id: 4, status: 'PENDENTE' }];
    query.mockResolvedValue(rows);

    await expect(reservaModel.findPending()).resolves.toBe(rows);

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE r.status = 'PENDENTE' ORDER BY b.data, b.hora_inicio"),
    );
  });
});

describe('reservaModel.decide', () => {
  function setupTransaction(rows) {
    pool.getConnection.mockResolvedValue(connection);
    connection.beginTransaction.mockResolvedValue(undefined);
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
    connection.release.mockImplementation(() => {});
    connection.execute.mockResolvedValueOnce([rows, []]);
  }

  it('aprova uma reserva pendente e registra o parecer na mesma transação', async () => {
    setupTransaction([{ id: 44, status: 'PENDENTE' }]);
    connection.execute
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    await expect(reservaModel.decide(44, 7, 'APROVADA', 'Conforme regras')).resolves.toBe(true);

    expect(connection.execute).toHaveBeenCalledTimes(3);
    expect(connection.execute.mock.calls[1]).toEqual([
      'UPDATE reservas SET status = ? WHERE id = ?',
      ['APROVADA', 44],
    ]);
    expect(connection.execute.mock.calls[2][0]).toMatch(/INSERT INTO aprovacoes/);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('rejeita reserva e desativa seus blocos antes de registrar o parecer', async () => {
    setupTransaction([{ id: 45, status: 'PENDENTE' }]);
    connection.execute
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

    await expect(reservaModel.decide(45, 8, 'REJEITADA', 'Horário incompatível')).resolves.toBe(
      true,
    );

    expect(connection.execute.mock.calls[2]).toEqual([
      'UPDATE reserva_blocos SET ativo = 0 WHERE reserva_id = ?',
      [45],
    ]);
    expect(connection.execute.mock.calls[3][0]).toMatch(/INSERT INTO aprovacoes/);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['inexistente', []],
    ['já analisada', [{ id: 44, status: 'APROVADA' }]],
  ])('retorna false e faz rollback para solicitação %s', async (_case, rows) => {
    setupTransaction(rows);

    await expect(reservaModel.decide(44, 7, 'APROVADA', 'Conforme regras')).resolves.toBe(false);

    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('desfaz a transação e libera a conexão se o registro da decisão falhar', async () => {
    setupTransaction([{ id: 46, status: 'PENDENTE' }]);
    connection.execute
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockRejectedValueOnce(new Error('falha ao inserir aprovação'));

    await expect(reservaModel.decide(46, 7, 'APROVADA', 'Conforme regras')).rejects.toThrow(
      'falha ao inserir aprovação',
    );

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});

describe('consultas de relatórios e ocorrências', () => {
  it('consulta totais de reservas por laboratório e situação', async () => {
    const rows = [{ laboratorio_id: 3, reservas_aprovadas: 2 }];
    query.mockResolvedValue(rows);

    await expect(reservaModel.findOccupancyReport()).resolves.toBe(rows);

    const sql = query.mock.calls.at(-1)[0];
    expect(sql).toMatch(/FROM laboratorios l JOIN areas a/);
    expect(sql).toMatch(/r\.status = 'APROVADA'/);
    expect(sql).toMatch(/r\.status = 'PENDENTE'/);
    expect(sql).toMatch(/r\.status = 'REJEITADA'/);
    expect(sql).toMatch(/r\.status = 'CANCELADA'/);
    expect(sql).toMatch(/GROUP BY a\.codigo, l\.id, l\.nome/);
  });

  it('consulta ocorrências com laboratório, equipamento e pessoas relacionadas', async () => {
    const rows = [{ id: 12, status: 'ABERTA', laboratorio_nome: 'Lab TI' }];
    query.mockResolvedValue(rows);

    await expect(reservaModel.findOccurrences()).resolves.toBe(rows);

    const sql = query.mock.calls.at(-1)[0];
    expect(sql).toMatch(/FROM ocorrencias o JOIN bancadas b/);
    expect(sql).toMatch(/JOIN laboratorios l ON l\.id = b\.laboratorio_id/);
    expect(sql).toMatch(/LEFT JOIN equipamentos e/);
    expect(sql).toMatch(/JOIN usuarios autor/);
    expect(sql).toMatch(/LEFT JOIN usuarios tratador/);
    expect(sql).toMatch(/ORDER BY FIELD\(o\.status/);
  });
});
