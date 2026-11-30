import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

const conexao = { id: 'conexao' };

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  withTransaction: jest.fn(async (work) => work(conexao)),
  query: jest.fn(),
  default: {},
}));

jest.unstable_mockModule('../../../src/models/trocaModel.js', () => ({
  lockBloco: jest.fn(),
  existePendenteDoSolicitante: jest.fn(),
  insert: jest.fn(),
  lockById: jest.fn(),
  existeConflito: jest.fn(),
  moverHorario: jest.fn(),
  criarReservaDaCessao: jest.fn(),
  cancelarSeFicouSemBlocos: jest.fn(),
  responder: jest.fn(),
  cancelarPendentesDosBlocos: jest.fn(),
  expirarVencidas: jest.fn(),
  listar: jest.fn(),
  findById: jest.fn(),
}));

const { withTransaction } = await import('../../../src/config/db.js');
const trocaModel = await import('../../../src/models/trocaModel.js');
const service = await import('../../../src/services/trocaServices.js');

// "Agora" fixo: segunda, 23/11/2026 10:00 em Maceió. Mais de 72 h = depois de 26/11 10:00.
const AGORA = DateTime.fromISO('2026-11-23T10:00:00', { zone: 'America/Maceio' });
const CTX = { solicitanteId: 2, unidadeId: 1, now: AGORA };

function bloco(extra = {}) {
  return {
    id: 70,
    reserva_id: 7,
    laboratorio_id: 1,
    data: '2026-12-01',
    hora_inicio: '18:30:00',
    hora_fim: '20:10:00',
    ativo: 1,
    reserva_status: 'APROVADA',
    docente_id: 5,
    unidade_id: 1,
    laboratorio_ativo: 1,
    area: 'TI',
    antecedencia_min_horas: 72,
    buffer_min: 5,
    lotacao_padrao: null,
    ...extra,
  };
}

beforeEach(() => {
  withTransaction.mockImplementation(async (work) => work(conexao));
  trocaModel.existePendenteDoSolicitante.mockResolvedValue(false);
  trocaModel.insert.mockResolvedValue(11);
  trocaModel.existeConflito.mockResolvedValue(false);
  trocaModel.findById.mockImplementation(async (id) => ({ id, status: 'ACEITA' }));
});

describe('dentroDoPrazo', () => {
  it('exige mais que a antecedência mínima da área', () => {
    expect(
      service.dentroDoPrazo(bloco({ data: '2026-11-26', hora_inicio: '10:00:00' }), AGORA),
    ).toBe(false);
    expect(service.dentroDoPrazo(bloco({ data: '2026-11-26', hora_inicio: '10:30' }), AGORA)).toBe(
      true,
    );
  });
});

describe('solicitarTroca', () => {
  it('cria uma troca MUTUA com o horário oferecido no mesmo laboratório', async () => {
    trocaModel.lockBloco.mockResolvedValueOnce(bloco()).mockResolvedValueOnce(
      bloco({
        id: 81,
        reserva_id: 8,
        docente_id: 2,
        data: '2026-12-03',
        hora_inicio: '07:30:00',
      }),
    );

    const resultado = await service.solicitarTroca(CTX, {
      bloco_alvo_id: 70,
      bloco_oferecido_id: 81,
      mensagem: '  Posso trocar?  ',
    });

    expect(resultado).toEqual({ id: 11, tipo: 'MUTUA', status: 'PENDENTE' });
    expect(trocaModel.insert).toHaveBeenCalledWith(
      conexao,
      expect.objectContaining({
        tipo: 'MUTUA',
        solicitante_id: 2,
        destinatario_id: 5,
        bloco_alvo_id: 70,
        alvo_data: '2026-12-01',
        bloco_oferecido_id: 81,
        oferecido_data: '2026-12-03',
        mensagem: 'Posso trocar?',
      }),
    );
  });

  it('cria uma CESSAO com os dados da turma de quem pede', async () => {
    trocaModel.lockBloco.mockResolvedValueOnce(bloco());

    await service.solicitarTroca(CTX, { bloco_alvo_id: 70, curso: 'Sistemas', qtd_alunos: '25' });

    expect(trocaModel.insert).toHaveBeenCalledWith(
      conexao,
      expect.objectContaining({
        tipo: 'CESSAO',
        curso: 'Sistemas',
        qtd_alunos: 25,
        disciplina: null,
        pap_codigo: null,
      }),
    );
  });

  it.each([
    [{}, 'bloco_alvo_id inválido'],
    [{ bloco_alvo_id: true }, 'bloco_alvo_id inválido'],
    [{ bloco_alvo_id: 70, bloco_oferecido_id: 'x' }, 'bloco_oferecido_id inválido'],
    [{ bloco_alvo_id: 70, bloco_oferecido_id: true }, 'bloco_oferecido_id inválido'],
    [
      { bloco_alvo_id: 70, mensagem: 'a'.repeat(501) },
      'mensagem deve ser um texto de até 500 caracteres',
    ],
  ])('recusa entrada inválida %j', async (body, mensagem) => {
    trocaModel.lockBloco.mockResolvedValue(bloco());
    await expect(service.solicitarTroca(CTX, body)).rejects.toMatchObject({
      code: 'INVALID_TROCA',
      message: mensagem,
    });
  });

  it('recusa CESSAO sem curso, com alunos demais ou, em Saúde, sem disciplina', async () => {
    trocaModel.lockBloco.mockResolvedValue(bloco());
    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, qtd_alunos: 10 }),
    ).rejects.toMatchObject({ code: 'INVALID_TROCA', message: expect.stringMatching(/curso/) });

    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, curso: 'Sistemas', qtd_alunos: true }),
    ).rejects.toMatchObject({
      code: 'INVALID_TROCA',
      message: expect.stringMatching(/qtd_alunos/),
    });

    trocaModel.lockBloco.mockResolvedValue(bloco({ area: 'SAUDE', lotacao_padrao: 35 }));
    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, curso: 'Enfermagem', qtd_alunos: 36 }),
    ).rejects.toMatchObject({ message: expect.stringMatching(/no máximo 35 alunos/) });
    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, curso: 'Enfermagem', qtd_alunos: 30 }),
    ).rejects.toMatchObject({ message: expect.stringMatching(/disciplina/) });

    trocaModel.insert.mockResolvedValue(99);
    await expect(
      service.solicitarTroca(CTX, {
        bloco_alvo_id: 70,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 30,
      }),
    ).resolves.toMatchObject({ id: 99, tipo: 'CESSAO' });
  });

  it('não deixa pedir o próprio horário, horário não aprovado, de outra unidade ou dentro das 72 h', async () => {
    trocaModel.lockBloco.mockResolvedValueOnce(bloco({ docente_id: 2 }));
    await expect(service.solicitarTroca(CTX, { bloco_alvo_id: 70 })).rejects.toMatchObject({
      code: 'INVALID_TROCA',
      message: 'Este horário já é seu',
    });

    trocaModel.lockBloco.mockResolvedValueOnce(bloco({ reserva_status: 'PENDENTE' }));
    await expect(service.solicitarTroca(CTX, { bloco_alvo_id: 70 })).rejects.toMatchObject({
      code: 'TROCA_INDISPONIVEL',
    });

    trocaModel.lockBloco.mockResolvedValueOnce(bloco({ unidade_id: 9 }));
    await expect(service.solicitarTroca(CTX, { bloco_alvo_id: 70 })).rejects.toMatchObject({
      code: 'BLOCK_NOT_FOUND',
    });

    trocaModel.lockBloco.mockResolvedValueOnce(bloco({ data: '2026-11-25' }));
    await expect(service.solicitarTroca(CTX, { bloco_alvo_id: 70 })).rejects.toMatchObject({
      code: 'TROCA_DEADLINE',
    });
    expect(trocaModel.insert).not.toHaveBeenCalled();
  });

  it('recusa oferta de outra pessoa, de outro laboratório ou pedido repetido', async () => {
    trocaModel.lockBloco
      .mockResolvedValueOnce(bloco())
      .mockResolvedValueOnce(bloco({ id: 81, docente_id: 9 }));
    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, bloco_oferecido_id: 81 }),
    ).rejects.toMatchObject({ code: 'TROCA_FORBIDDEN' });

    trocaModel.lockBloco
      .mockResolvedValueOnce(bloco())
      .mockResolvedValueOnce(bloco({ id: 81, docente_id: 2, laboratorio_id: 3 }));
    await expect(
      service.solicitarTroca(CTX, { bloco_alvo_id: 70, bloco_oferecido_id: 81 }),
    ).rejects.toMatchObject({ message: 'O horário oferecido precisa ser no mesmo laboratório' });

    trocaModel.lockBloco.mockResolvedValueOnce(bloco());
    trocaModel.existePendenteDoSolicitante.mockResolvedValueOnce(true);
    await expect(service.solicitarTroca(CTX, { bloco_alvo_id: 70 })).rejects.toMatchObject({
      code: 'TROCA_DUPLICADA',
    });
  });

  it('trava os dois blocos em ordem crescente de ID na troca MUTUA', async () => {
    trocaModel.lockBloco
      .mockResolvedValueOnce(bloco({ id: 50, reserva_id: 8, docente_id: 2 }))
      .mockResolvedValueOnce(bloco({ id: 90, docente_id: 5 }));

    await service.solicitarTroca(CTX, { bloco_alvo_id: 90, bloco_oferecido_id: 50 });

    expect(trocaModel.lockBloco.mock.calls.map((c) => c[1])).toEqual([50, 90]);
  });
});

describe('responderTroca', () => {
  const CTX_DEST = { usuarioId: 5, unidadeId: 1, now: AGORA };

  function troca(extra = {}) {
    return {
      id: 11,
      unidade_id: 1,
      tipo: 'MUTUA',
      status: 'PENDENTE',
      solicitante_id: 2,
      destinatario_id: 5,
      bloco_alvo_id: 70,
      alvo_data: '2026-12-01',
      alvo_hora_inicio: '18:30:00',
      alvo_hora_fim: '20:10:00',
      bloco_oferecido_id: 81,
      oferecido_data: '2026-12-03',
      oferecido_hora_inicio: '07:30:00',
      oferecido_hora_fim: '09:10:00',
      ...extra,
    };
  }
  const oferecido = () =>
    bloco({
      id: 81,
      reserva_id: 8,
      docente_id: 2,
      data: '2026-12-03',
      hora_inicio: '07:30:00',
      hora_fim: '09:10:00',
    });

  it('expira os vencidos antes e aplica a troca MUTUA trocando data e hora dos dois blocos', async () => {
    trocaModel.lockById.mockResolvedValue(troca());
    trocaModel.lockBloco.mockResolvedValueOnce(bloco()).mockResolvedValueOnce(oferecido());

    const resultado = await service.responderTroca(11, CTX_DEST, {
      acao: 'aceitar',
      resposta: 'Ok',
    });

    expect(trocaModel.expirarVencidas).toHaveBeenCalledWith('2026-11-23 10:00:00', 1);
    expect(trocaModel.existeConflito).toHaveBeenCalledWith(
      conexao,
      expect.objectContaining({ data: '2026-12-03', ignorar: [70, 81], buffer_min: 5 }),
    );
    expect(trocaModel.moverHorario).toHaveBeenCalledWith(conexao, 70, {
      data: '2026-12-03',
      hora_inicio: '07:30:00',
      hora_fim: '09:10:00',
    });
    expect(trocaModel.moverHorario).toHaveBeenCalledWith(conexao, 81, {
      data: '2026-12-01',
      hora_inicio: '18:30:00',
      hora_fim: '20:10:00',
    });
    expect(trocaModel.responder).toHaveBeenCalledWith(
      conexao,
      11,
      'ACEITA',
      'Ok',
      null,
      '2026-11-23 10:00:00',
    );
    expect(trocaModel.cancelarPendentesDosBlocos).toHaveBeenCalledWith(
      conexao,
      [70, 81],
      11,
      '2026-11-23 10:00:00',
    );
    expect(resultado).toEqual({ id: 11, status: 'ACEITA' });
  });

  it('na CESSAO aceita cria a reserva de quem pediu e cancela a original se ficar sem blocos', async () => {
    trocaModel.lockById.mockResolvedValue(
      troca({
        tipo: 'CESSAO',
        bloco_oferecido_id: null,
        oferecido_data: null,
        curso: 'Sistemas',
        disciplina: null,
        qtd_alunos: 20,
        pap_codigo: null,
      }),
    );
    trocaModel.lockBloco.mockResolvedValueOnce(bloco());
    trocaModel.criarReservaDaCessao.mockResolvedValue({ id: 99, codigo: 'TI-2026-00099' });

    await service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' });

    expect(trocaModel.criarReservaDaCessao).toHaveBeenCalledWith(
      conexao,
      expect.objectContaining({
        docente_id: 2,
        laboratorio_id: 1,
        curso: 'Sistemas',
        qtd_alunos: 20,
      }),
      { blocoId: 70, trocaId: 11, ano: 2026 },
    );
    expect(trocaModel.cancelarSeFicouSemBlocos).toHaveBeenCalledWith(conexao, 7);
    expect(trocaModel.responder).toHaveBeenCalledWith(
      conexao,
      11,
      'ACEITA',
      null,
      99,
      '2026-11-23 10:00:00',
    );
    expect(trocaModel.moverHorario).not.toHaveBeenCalled();
  });

  it('não aplica a troca quando há conflito com outra reserva', async () => {
    trocaModel.lockById.mockResolvedValue(troca());
    trocaModel.lockBloco.mockResolvedValueOnce(bloco()).mockResolvedValueOnce(oferecido());
    trocaModel.existeConflito.mockResolvedValueOnce(true);

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'RESERVATION_TIME_CONFLICT',
    });
    expect(trocaModel.moverHorario).not.toHaveBeenCalled();
  });

  it('traduz ER_DUP_ENTRY em RESERVATION_TIME_CONFLICT (409) ao mover horários', async () => {
    trocaModel.lockById.mockResolvedValue(troca());
    trocaModel.lockBloco.mockResolvedValueOnce(bloco()).mockResolvedValueOnce(oferecido());
    const dupError = new Error('Duplicate entry');
    dupError.code = 'ER_DUP_ENTRY';
    dupError.errno = 1062;
    trocaModel.moverHorario.mockRejectedValueOnce(dupError);

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'RESERVATION_TIME_CONFLICT',
    });
  });

  it('encerra o pedido quando o laboratório ficou inativo antes do aceite', async () => {
    trocaModel.lockById.mockResolvedValue(troca());
    trocaModel.lockBloco
      .mockResolvedValueOnce(bloco({ laboratorio_ativo: 0 }))
      .mockResolvedValueOnce(oferecido());

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'TROCA_INDISPONIVEL',
    });
    expect(trocaModel.responder).toHaveBeenCalledWith(
      conexao,
      11,
      'CANCELADA',
      'Um dos horários mudou ou foi cancelado',
      null,
      '2026-11-23 10:00:00',
    );
  });

  it('encerra o pedido (com commit) quando um dos horários mudou', async () => {
    trocaModel.lockById.mockResolvedValue(troca());
    trocaModel.lockBloco
      .mockResolvedValueOnce(bloco({ hora_inicio: '19:00:00' }))
      .mockResolvedValueOnce(oferecido());

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'TROCA_INDISPONIVEL',
    });
    expect(trocaModel.responder).toHaveBeenCalledWith(
      conexao,
      11,
      'CANCELADA',
      'Um dos horários mudou ou foi cancelado',
      null,
      '2026-11-23 10:00:00',
    );
    expect(trocaModel.moverHorario).not.toHaveBeenCalled();
  });

  it('recusa e cancelamento: cada um só pela pessoa certa', async () => {
    trocaModel.lockById.mockResolvedValue(troca());

    await service.responderTroca(11, CTX_DEST, { acao: 'RECUSAR', resposta: 'Não dá' });
    expect(trocaModel.responder).toHaveBeenCalledWith(
      conexao,
      11,
      'RECUSADA',
      'Não dá',
      null,
      '2026-11-23 10:00:00',
    );

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'CANCELAR' })).rejects.toMatchObject({
      code: 'TROCA_FORBIDDEN',
    });
    await expect(
      service.responderTroca(11, { ...CTX_DEST, usuarioId: 2 }, { acao: 'ACEITAR' }),
    ).rejects.toMatchObject({ code: 'TROCA_FORBIDDEN' });

    await service.responderTroca(11, { ...CTX_DEST, usuarioId: 2 }, { acao: 'CANCELAR' });
    expect(trocaModel.responder).toHaveBeenLastCalledWith(
      conexao,
      11,
      'CANCELADA',
      null,
      null,
      '2026-11-23 10:00:00',
    );
  });

  it('esconde pedido de terceiros e recusa pedido que não está pendente ou ação inválida', async () => {
    trocaModel.lockById.mockResolvedValueOnce(troca());
    await expect(
      service.responderTroca(11, { ...CTX_DEST, usuarioId: 99 }, { acao: 'ACEITAR' }),
    ).rejects.toMatchObject({ code: 'TROCA_NOT_FOUND' });

    trocaModel.lockById.mockResolvedValueOnce(troca({ status: 'EXPIRADA' }));
    await expect(service.responderTroca(11, CTX_DEST, { acao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'TROCA_NOT_PENDING',
    });

    await expect(service.responderTroca(11, CTX_DEST, { acao: 'TALVEZ' })).rejects.toMatchObject({
      code: 'INVALID_TROCA',
    });
  });
});

describe('listarTrocas', () => {
  it('expira os vencidos e lista recebidas ou enviadas', async () => {
    trocaModel.listar.mockResolvedValue([{ id: 1 }]);

    await expect(
      service.listarTrocas({ usuarioId: 2, unidadeId: 1, tipo: 'enviadas', now: AGORA }),
    ).resolves.toEqual([{ id: 1 }]);
    expect(trocaModel.expirarVencidas).toHaveBeenCalledWith('2026-11-23 10:00:00', 1);
    expect(trocaModel.listar).toHaveBeenCalledWith({
      usuarioId: 2,
      tipo: 'enviadas',
      unidadeId: 1,
    });

    await expect(
      service.listarTrocas({ usuarioId: 2, unidadeId: 1, tipo: 'todas' }),
    ).rejects.toMatchObject({ code: 'INVALID_TROCA' });
  });
});
