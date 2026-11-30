import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

const connection = {
  beginTransaction: jest.fn(),
  execute: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};
jest.unstable_mockModule('../../../src/config/db.js', () => ({
  default: { getConnection: jest.fn() },
  query: jest.fn(),
  withTransaction: jest.fn(),
}));

const { query } = await import('../../../src/config/db.js');
const reservationModel = await import('../../../src/models/reservationModel.js');

const rules = {
  id: 7,
  ativo: 1,
  area_id: 1,
  codigo: 'SAUDE',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};

describe('reservationModel', () => {
  it('filtra minhas reservas usando o agora recebido pelo Node e projeta campos detalhados de reserva e bloco', async () => {
    query.mockResolvedValue([]);

    await reservationModel.findMine(
      3,
      'proximas',
      DateTime.fromISO('2026-11-11T12:00:00', { zone: 'America/Maceio' }),
    );

    const sql = query.mock.calls[0][0];
    expect(sql).toMatch(/TIMESTAMP\(rb\.data, rb\.hora_fim\) >= \?/);
    expect(sql).not.toMatch(/NOW\(\)/);
    expect(sql).toMatch(/rb\.id AS bloco_id/);
    expect(sql).toMatch(/r\.curso/);
    expect(sql).toMatch(/r\.disciplina/);
    expect(sql).toMatch(/r\.qtd_alunos/);
    expect(sql).toMatch(/rb\.qtd_alunos AS bloco_qtd_alunos/);
    expect(sql).toMatch(/p\.codigo AS pap_codigo/);
    expect(sql).toMatch(/LEFT JOIN paps p ON p\.reserva_id = r\.id/);
    expect(query.mock.calls[0][1]).toEqual([3, '2026-11-11 12:00:00']);
  });

  it('usa a mesma referência temporal no histórico', async () => {
    query.mockResolvedValue([]);

    await reservationModel.findMine(
      3,
      'historico',
      DateTime.fromISO('2026-11-11T12:00:00', { zone: 'America/Maceio' }),
    );

    expect(query.mock.calls[0][0]).toMatch(/status IN \('REJEITADA','CANCELADA'\)/);
    expect(query.mock.calls[0][0]).toMatch(/TIMESTAMP\(rb\.data, rb\.hora_fim\) < \?/);
    expect(query.mock.calls[0][1]).toEqual([3, '2026-11-11 12:00:00']);
  });

  it('busca regras da área pelo laboratório, com ou sem unidade_id', async () => {
    query.mockResolvedValueOnce([rules]).mockResolvedValueOnce([rules]);

    await expect(reservationModel.getLaboratoryRules(7)).resolves.toEqual(rules);
    expect(query.mock.calls[0][0]).toMatch(/JOIN areas a ON a\.id = l\.area_id/);
    // Sem este campo a validação dos blocos de 50 min de Saúde não roda
    expect(query.mock.calls[0][0]).toMatch(/a\.duracao_bloco_min/);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE l.id = ?'), [7]);

    await expect(reservationModel.getLaboratoryRules(7, 2)).resolves.toEqual(rules);
    expect(query.mock.calls[1][1]).toEqual([7, 2]);
  });

  it('filtra e valida unidade_id em create, findWithFilters, findById, findMine, findPapFile, approveById, rejectById e cancelById', async () => {
    // create rejeita laboratório de outra unidade
    connection.execute.mockResolvedValueOnce([[{ ...rules, unidade_id: 1 }], []]);
    await expect(
      reservationModel.create(connection, {
        unidade_id: 2,
        docente_id: 3,
        laboratorio_id: 7,
        horarios: [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '10:50' }],
      }),
    ).rejects.toMatchObject({ code: 'LABORATORY_NOT_FOUND' });

    // findWithFilters com unidade_id
    query.mockResolvedValueOnce([]);
    await reservationModel.findWithFilters({ unidade_id: 2, status: 'PENDENTE' });
    expect(query.mock.calls[0][1]).toEqual([2, 'PENDENTE']);

    // findById com unidadeId
    query.mockResolvedValueOnce([]);
    await expect(reservationModel.findById(8, 2)).resolves.toBeNull();
    expect(query.mock.calls[1][1]).toEqual([8, 2]);

    // findMine com unidade_id
    query.mockResolvedValueOnce([]);
    await reservationModel.findMine(
      3,
      'proximas',
      DateTime.fromISO('2026-11-11T12:00:00', { zone: 'America/Manaus' }),
      { unidade_id: 2, timezone: 'America/Manaus' },
    );
    expect(query.mock.calls[2][1]).toEqual([3, 2, '2026-11-11 12:00:00']);

    // findPapFile com unidadeId
    query.mockResolvedValueOnce([]);
    await expect(reservationModel.findPapFile(8, 2)).resolves.toBeNull();
    expect(query.mock.calls[3][1]).toEqual([8, 2]);

    // approveById e cancelById retornam false se reserva for de outra unidade
    connection.execute.mockResolvedValueOnce([
      [{ id: 8, unidade_id: 1, status: 'PENDENTE', laboratorio_id: 7, laboratorio_ativo: 1 }],
      [],
    ]);
    await expect(reservationModel.approveById(connection, 8, 4, null, null, 2)).resolves.toBe(
      false,
    );

    connection.execute.mockResolvedValueOnce([
      [{ id: 8, unidade_id: 1, docente_id: 3, status: 'PENDENTE' }],
      [],
    ]);
    await expect(
      reservationModel.cancelById(connection, 8, {
        usuarioId: 3,
        perfil: 'DOCENTE',
        unidadeId: 2,
      }),
    ).resolves.toBe(false);
  });

  it('impede reserva simultânea do mesmo docente em outro laboratório no mesmo horário', async () => {
    const horarios = [
      {
        data: '2026-12-01',
        hora_inicio: '10:00',
        hora_fim: '10:50',
        grupo: 1,
        qtd_alunos: 35,
      },
    ];
    connection.execute
      .mockResolvedValueOnce([[rules], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([[{ id: 44 }], []]);

    await expect(
      reservationModel.create(connection, {
        docente_id: 3,
        laboratorio_id: 7,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 35,
        horarios,
      }),
    ).rejects.toMatchObject({
      code: 'DOCENTE_TIME_CONFLICT',
    });
  });

  it('cria reserva pendente com blocos ativos para reservar o horário imediatamente', async () => {
    const reservation = { id: 8, status: 'PENDENTE', area: 'SAUDE' };
    const horarios = [
      {
        data: '2026-12-01',
        hora_inicio: '10:00',
        hora_fim: '10:50',
        grupo: 1,
        qtd_alunos: 35,
      },
    ];
    connection.execute
      .mockResolvedValueOnce([[rules], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{ insertId: 8 }, []])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([[reservation], []]);

    await expect(
      reservationModel.create(connection, {
        docente_id: 3,
        laboratorio_id: 7,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 35,
        pap: { codigo: 'PAP-1', descricao: null },
        horarios,
      }),
    ).resolves.toEqual({ ...reservation, codigo: 'SAU-2026-00008', horarios, pap: null });

    expect(connection.execute.mock.calls[0][0]).toMatch(/SELECT[\s\S]+FOR UPDATE/);
    expect(connection.execute.mock.calls[1][0]).toMatch(/'PENDENTE'/);
    expect(connection.execute.mock.calls[1][1]).toEqual([
      7,
      '2026-12-01',
      '2026-12-01',
      '10:50',
      5,
      '2026-12-01',
      '10:00',
      5,
    ]);
    expect(connection.execute.mock.calls[2][0]).toMatch(
      /r\.docente_id = \? AND rb\.laboratorio_id <> \?/,
    );
    expect(connection.execute.mock.calls[3]).toEqual([
      expect.stringContaining('INSERT INTO reservas'),
      [3, 7, null, null, 'Enfermagem', 'Anatomia', 35, null],
    ]);
    expect(connection.execute.mock.calls[4]).toEqual([
      'INSERT INTO paps (reserva_id, codigo, descricao) VALUES (?, ?, ?)',
      [8, 'PAP-1', null],
    ]);
    expect(connection.execute.mock.calls[5][0]).toMatch(/ativo\)/);
    expect(connection.execute.mock.calls[5][1]).toEqual([
      8,
      7,
      '2026-12-01',
      '10:00',
      '10:50',
      1,
      35,
      true,
    ]);
    expect(connection.execute).toHaveBeenCalledTimes(8);
    expect(connection.execute.mock.calls[6][0]).toMatch(/a\.codigo AS area/);
    expect(connection.execute.mock.calls[6][0]).toMatch(/WHERE r\.id = \?/);
    expect(connection.execute.mock.calls[6][1]).toEqual([8]);
    expect(connection.execute.mock.calls[7][0]).toMatch(/UPDATE reservas SET codigo/);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).not.toHaveBeenCalled();
  });

  it('não cria reserva em laboratório inativo', async () => {
    connection.execute.mockResolvedValueOnce([[{ ...rules, ativo: 0 }], []]);

    await expect(
      reservationModel.create(connection, {
        laboratorio_id: 7,
        horarios: [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '11:00' }],
      }),
    ).rejects.toMatchObject({ code: 'LABORATORY_INACTIVE' });

    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).not.toHaveBeenCalled();
  });

  it('reverte a reserva se a gravação de um bloco falhar', async () => {
    connection.execute
      .mockResolvedValueOnce([[rules], []])
      .mockResolvedValueOnce([{ insertId: 8 }, []])
      .mockRejectedValueOnce(new Error('boom'));

    await expect(
      reservationModel.create(connection, {
        docente_id: 3,
        laboratorio_id: 7,
        horarios: [{ data: '2026-12-01', hora_inicio: '09:00', hora_fim: '10:00' }],
      }),
    ).rejects.toThrow('boom');

    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).not.toHaveBeenCalled();
  });

  it('aprova reserva pendente após validar conflitos com buffer e ativa os blocos', async () => {
    connection.execute
      .mockResolvedValueOnce([
        [{ id: 8, status: 'PENDENTE', laboratorio_id: 7, laboratorio_ativo: 1, buffer_min: 5 }],
        [],
      ])
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([
        [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '11:00' }],
        [],
      ])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []]);

    await expect(
      reservationModel.approveById(connection, 8, 4, 'Documentação conferida'),
    ).resolves.toBe(true);

    expect(connection.execute.mock.calls[3][0]).toMatch(/r\.status = 'APROVADA'/);
    expect(connection.execute.mock.calls[3][0]).toMatch(/DATE_ADD/);
    expect(connection.execute.mock.calls[3][1]).toEqual([
      7,
      8,
      '2026-12-01',
      '2026-12-01',
      '11:00',
      5,
      '2026-12-01',
      '10:00',
      5,
    ]);
    expect(connection.execute.mock.calls[4]).toEqual([
      'INSERT INTO aprovacoes (reserva_id, avaliador_id, decisao, justificativa) VALUES (?, ?, ?, ?)',
      [8, 4, 'APROVADA', 'Documentação conferida'],
    ]);
    expect(connection.execute.mock.calls[5]).toEqual([
      "UPDATE reservas SET status = 'APROVADA' WHERE id = ?",
      [8],
    ]);
    expect(connection.execute.mock.calls[6]).toEqual([
      'UPDATE reserva_blocos SET ativo = TRUE WHERE reserva_id = ?',
      [8],
    ]);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).not.toHaveBeenCalled();
  });

  it('mantém reserva pendente quando aprovação encontra conflito', async () => {
    connection.execute
      .mockResolvedValueOnce([
        [{ id: 8, status: 'PENDENTE', laboratorio_id: 7, laboratorio_ativo: 1, buffer_min: 5 }],
        [],
      ])
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([
        [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '11:00' }],
        [],
      ])
      .mockResolvedValueOnce([[{ id: 42 }], []]);

    await expect(reservationModel.approveById(connection, 8, 4)).rejects.toMatchObject({
      code: 'RESERVATION_TIME_CONFLICT',
    });

    expect(connection.execute).toHaveBeenCalledTimes(4);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('não permite decidir novamente uma reserva que não está pendente', async () => {
    connection.execute.mockResolvedValueOnce([
      [{ id: 8, status: 'APROVADA', laboratorio_id: 7, laboratorio_ativo: 1, buffer_min: 5 }],
      [],
    ]);

    await expect(reservationModel.approveById(connection, 8, 4)).rejects.toMatchObject({
      code: 'RESERVATION_NOT_PENDING',
    });
    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('rejeita solicitação pendente, registra justificativa e mantém blocos inativos', async () => {
    connection.execute
      .mockResolvedValueOnce([
        [{ id: 8, status: 'PENDENTE', laboratorio_id: 7, laboratorio_ativo: 1 }],
        [],
      ])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []]);

    await expect(reservationModel.rejectById(connection, 8, 4, 'Falta autorização')).resolves.toBe(
      true,
    );

    expect(connection.execute.mock.calls[1]).toEqual([
      'INSERT INTO aprovacoes (reserva_id, avaliador_id, decisao, justificativa) VALUES (?, ?, ?, ?)',
      [8, 4, 'REJEITADA', 'Falta autorização'],
    ]);
    expect(connection.execute.mock.calls[2]).toEqual([
      "UPDATE reservas SET status = 'REJEITADA' WHERE id = ?",
      [8],
    ]);
    expect(connection.execute.mock.calls[3]).toEqual([
      'UPDATE reserva_blocos SET ativo = FALSE WHERE reserva_id = ?',
      [8],
    ]);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('cancela reserva sem apagar e desativa seus blocos', async () => {
    connection.execute
      .mockResolvedValueOnce([
        [{ docente_id: 3, status: 'APROVADA', inicio: '2099-01-01 10:00:00' }],
        [],
      ])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([{}, []]);

    await expect(
      reservationModel.cancelById(connection, 8, { usuarioId: 3, perfil: 'DOCENTE' }),
    ).resolves.toBe(true);

    expect(connection.execute.mock.calls[1]).toEqual([
      "UPDATE reservas SET status = 'CANCELADA' WHERE id = ?",
      [8],
    ]);
    expect(connection.execute.mock.calls[2]).toEqual([
      'UPDATE reserva_blocos SET ativo = FALSE WHERE reserva_id = ?',
      [8],
    ]);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('não permite cancelar uma reserva rejeitada ou já cancelada', async () => {
    connection.execute.mockResolvedValueOnce([[{ docente_id: 3, status: 'REJEITADA' }], []]);

    await expect(
      reservationModel.cancelById(connection, 8, { usuarioId: 3, perfil: 'DOCENTE' }),
    ).rejects.toMatchObject({ code: 'RESERVATION_NOT_CANCELLABLE' });
    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('não permite que outro docente cancele a reserva', async () => {
    connection.execute.mockResolvedValueOnce([[{ docente_id: 3 }], []]);

    await expect(
      reservationModel.cancelById(connection, 8, { usuarioId: 4, perfil: 'DOCENTE' }),
    ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });

    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('não permite que Técnico opere fora da própria área', async () => {
    connection.execute.mockResolvedValueOnce([[{ docente_id: 3, area_id: 1 }], []]);

    await expect(
      reservationModel.cancelById(connection, 8, {
        usuarioId: 4,
        perfil: 'TECNICO',
        areaId: 2,
      }),
    ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('rejeita cancelamento aprovado na borda de 24 horas', async () => {
    connection.execute.mockResolvedValueOnce([
      [{ docente_id: 3, status: 'APROVADA', inicio: '2026-11-12 12:00:00' }],
      [],
    ]);

    await expect(
      reservationModel.cancelById(connection, 8, {
        usuarioId: 3,
        perfil: 'DOCENTE',
        now: DateTime.fromISO('2026-11-11T12:00:00', { zone: 'America/Maceio' }),
      }),
    ).rejects.toMatchObject({ code: 'RESERVATION_CANCEL_DEADLINE' });
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('busca o arquivo PAP pelo id da reserva', async () => {
    query.mockResolvedValueOnce([{ conteudo: Buffer.from('x'), mime_type: 'application/pdf' }]);

    await expect(reservationModel.findPapFile(8)).resolves.toEqual(
      expect.objectContaining({ mime_type: 'application/pdf' }),
    );
    expect(query).toHaveBeenCalledWith(expect.stringContaining('FROM paps'), [8]);
  });

  it('devolve false ao tentar cancelar reserva inexistente', async () => {
    connection.execute.mockResolvedValueOnce([[], []]);

    await expect(
      reservationModel.cancelById(connection, 8, { usuarioId: 4, perfil: 'DOCENTE' }),
    ).resolves.toBe(false);
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('lista e busca reservas', async () => {
    query
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])
      .mockResolvedValueOnce([{ id: 8 }])
      .mockResolvedValueOnce([]);

    await expect(reservationModel.findAll()).resolves.toEqual([{ id: 1 }, { id: 2 }]);
    await expect(reservationModel.findById(8)).resolves.toEqual({ id: 8 });
    await expect(reservationModel.findById(99)).resolves.toBeNull();
    expect(query.mock.calls[0][0]).toMatch(/a\.codigo AS area/);
    expect(query.mock.calls[0][0]).toMatch(/ORDER BY r\.id/);
    expect(query.mock.calls[1][0]).toMatch(/a\.codigo AS area/);
    expect(query.mock.calls[1][0]).toMatch(/WHERE r\.id = \?/);
    expect(query).toHaveBeenNthCalledWith(2, expect.any(String), [8]);
    expect(query).toHaveBeenNthCalledWith(3, expect.any(String), [99]);
  });

  describe('findNotificationDataById', () => {
    it('junta reserva, docente, laboratório, justificativa e blocos formatados', async () => {
      const linha = {
        id: 8,
        docente_id: 3,
        docente_nome: 'Maria Souza',
        docente_email: 'maria@faculdade.edu.br',
        laboratorio_nome: 'Laboratório de Anatomia',
        justificativa: null,
      };
      const blocos = [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '10:50', grupo: 1 }];
      query.mockResolvedValueOnce([linha]).mockResolvedValueOnce(blocos);

      await expect(reservationModel.findNotificationDataById(8)).resolves.toEqual({
        ...linha,
        blocos,
      });

      expect(query.mock.calls[0][0]).toMatch(/JOIN usuarios u ON u\.id = r\.docente_id/);
      expect(query.mock.calls[0][1]).toEqual([8]);
      // Conta anonimizada pela LGPD sai sem email, e o aviso não é enviado.
      expect(query.mock.calls[0][0]).toMatch(
        /CASE WHEN u\.anonimizado_em IS NULL THEN u\.email END AS docente_email/,
      );
      expect(query.mock.calls[1][0]).toMatch(/FROM reserva_blocos/);
      expect(query.mock.calls[1][1]).toEqual([8]);
    });

    it('devolve null quando a reserva não existe, sem buscar os blocos', async () => {
      query.mockResolvedValueOnce([]);

      await expect(reservationModel.findNotificationDataById(99)).resolves.toBeNull();
      expect(query).toHaveBeenCalledTimes(1);
    });
  });

  it('findMine calcula situacao_aula e retorna bloco_id e timestamps de uso', async () => {
    query.mockResolvedValueOnce([
      {
        id: 1,
        bloco_id: 10,
        data: '2026-11-12',
        hora_inicio: '14:00',
        hora_fim: '15:40',
        iniciado_em: '2026-11-12 14:05:00',
        encerrado_em: null,
      },
      {
        id: 2,
        bloco_id: 20,
        data: '2026-11-12',
        hora_inicio: '16:00',
        hora_fim: '17:40',
        iniciado_em: null,
        encerrado_em: null,
      },
    ]);

    const res = await reservationModel.findMine(
      3,
      'proximas',
      DateTime.fromISO('2026-11-12T14:30:00', { zone: 'America/Maceio' }),
    );

    expect(res).toHaveLength(2);
    expect(res[0].bloco_id).toBe(10);
    expect(res[0].situacao_aula).toBe('EM_ANDAMENTO');
    expect(res[0].iniciado_em).toBe('2026-11-12 14:05:00');
    expect(res[0].encerrado_em).toBeNull();

    expect(res[1].bloco_id).toBe(20);
    expect(res[1].situacao_aula).toBe('NAO_INICIADA');
  });

  it('hydrate adiciona bloco_id, situacao_aula e timestamps aos itens de horarios', async () => {
    const reservationRow = {
      id: 5,
      docente_id: 3,
      pap_codigo: 'PAP-9',
      pap_nome_arquivo: null,
    };
    const blockRow = {
      bloco_id: 50,
      reserva_id: 5,
      data: '2026-11-12',
      hora_inicio: '14:00:00',
      hora_fim: '15:40:00',
      grupo: 1,
      qtd_alunos: 30,
      iniciado_em: '2026-11-12 14:00:00',
      encerrado_em: '2026-11-12 15:30:00',
    };

    query.mockResolvedValueOnce([reservationRow]).mockResolvedValueOnce([blockRow]);

    const res = await reservationModel.findById(5);
    expect(res.horarios).toHaveLength(1);
    expect(res.horarios[0]).toEqual({
      bloco_id: 50,
      reserva_id: 5,
      data: '2026-11-12',
      hora_inicio: '14:00',
      hora_fim: '15:40',
      grupo: 1,
      qtd_alunos: 30,
      situacao_aula: 'FINALIZADA',
      iniciado_em: '2026-11-12 14:00:00',
      encerrado_em: '2026-11-12 15:30:00',
    });
  });

  describe('findByCodigo', () => {
    it('busca a reserva por código exato (normalizado) e hidrata horários', async () => {
      const reservationRow = {
        id: 21,
        codigo: 'SAU-2026-00021',
        docente_id: 3,
        area_id: 1,
        area: 'SAUDE',
        pap_codigo: null,
        pap_nome_arquivo: null,
        pap_mime_type: null,
        pap_tamanho_bytes: null,
      };
      query.mockResolvedValueOnce([reservationRow]).mockResolvedValueOnce([]);

      const res = await reservationModel.findByCodigo('SAU-2026-00021');

      expect(query.mock.calls[0][0]).toMatch(/WHERE r\.codigo = \?/);
      expect(query.mock.calls[0][1]).toEqual(['SAU-2026-00021']);
      expect(res.codigo).toBe('SAU-2026-00021');
      expect(res.horarios).toEqual([]);
    });

    it('filtra por r.unidade_id quando unidadeId é informado', async () => {
      query.mockResolvedValueOnce([]);

      await expect(reservationModel.findByCodigo('SAU-2026-00021', 2)).resolves.toBeNull();
      expect(query.mock.calls[0][0]).toMatch(/WHERE r\.codigo = \? AND r\.unidade_id = \?/);
      expect(query.mock.calls[0][1]).toEqual(['SAU-2026-00021', 2]);
    });

    it('retorna null quando nenhuma reserva possui o código', async () => {
      query.mockResolvedValueOnce([]);

      await expect(reservationModel.findByCodigo('SAU-2026-99999')).resolves.toBeNull();
    });
  });
});
