import { getTrocas, responderTroca, solicitarTroca } from './trocaApi.js';

function respostaJson(corpo) {
  return { ok: true, status: 200, json: async () => corpo };
}

function corpoEnviado() {
  return JSON.parse(globalThis.fetch.mock.calls.at(-1)[1].body);
}

describe('trocaApi', () => {
  beforeEach(() => {
    globalThis.fetch = jest.fn().mockResolvedValue(respostaJson({ data: { id: 5 } }));
  });

  it('solicitarTroca manda só o bloco oferecido na troca mútua', async () => {
    await solicitarTroca({ blocoAlvoId: 70, blocoOferecidoId: 81, mensagem: '  oi ', curso: 'X' });

    expect(globalThis.fetch.mock.calls.at(-1)[0]).toContain('/api/trocas');
    expect(corpoEnviado()).toEqual({ bloco_alvo_id: 70, bloco_oferecido_id: 81, mensagem: 'oi' });
  });

  it('solicitarTroca manda os dados da turma na cessão', async () => {
    await solicitarTroca({
      blocoAlvoId: 70,
      curso: ' Enfermagem ',
      disciplina: 'Anatomia',
      qtdAlunos: '20',
      papCodigo: 'PAP-1',
    });

    expect(corpoEnviado()).toEqual({
      bloco_alvo_id: 70,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      qtd_alunos: 20,
      pap_codigo: 'PAP-1',
    });
  });

  it('valida ids antes de chamar a API', async () => {
    await expect(solicitarTroca({ blocoAlvoId: 'x' })).rejects.toThrow('Horário inválido');
    await expect(responderTroca(0, 'ACEITAR')).rejects.toThrow('Pedido de troca inválido');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('getTrocas lista recebidas ou enviadas e responderTroca faz o PATCH', async () => {
    globalThis.fetch.mockResolvedValueOnce(respostaJson({ data: [{ id: 1 }] }));
    await expect(getTrocas('enviadas')).resolves.toEqual([{ id: 1 }]);
    expect(globalThis.fetch.mock.calls.at(-1)[0]).toContain('/api/trocas?tipo=enviadas');

    await responderTroca(5, 'RECUSAR', ' não dá ');
    expect(globalThis.fetch.mock.calls.at(-1)[0]).toContain('/api/trocas/5');
    expect(globalThis.fetch.mock.calls.at(-1)[1].method).toBe('PATCH');
    expect(corpoEnviado()).toEqual({ acao: 'RECUSAR', resposta: 'não dá' });
  });
});
