import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  default: { getConnection: jest.fn() },
  query: jest.fn(),
}));

const { default: pool, query } = await import('../../../src/config/db.js');
const model = await import('../../../src/models/reservaBlocoModel.js');

describe('reservaBlocoModel (unit)', () => {
  let connection;

  beforeEach(() => {
    connection = {
      beginTransaction: jest.fn().mockResolvedValue(),
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue(),
      release: jest.fn().mockResolvedValue(),
      execute: jest.fn(),
    };
    pool.getConnection.mockResolvedValue(connection);
  });

  describe('calcularSituacaoAula', () => {
    const dataHoje = '2026-11-12';

    it('retorna NAO_INICIADA quando não há iniciado_em', () => {
      const res = model.calcularSituacaoAula({
        data: dataHoje,
        hora_fim: '18:00',
        iniciado_em: null,
      });
      expect(res).toBe('NAO_INICIADA');
    });

    it('retorna FINALIZADA quando há encerrado_em', () => {
      const res = model.calcularSituacaoAula({
        data: dataHoje,
        hora_fim: '18:00',
        iniciado_em: '2026-11-12 16:00:00',
        encerrado_em: '2026-11-12 17:00:00',
      });
      expect(res).toBe('FINALIZADA');
    });

    it('retorna EM_ANDAMENTO quando aula aberta e agora <= hora_fim', () => {
      const agora = DateTime.fromISO(`${dataHoje}T17:30:00`, { zone: 'America/Maceio' });
      const res = model.calcularSituacaoAula(
        {
          data: dataHoje,
          hora_fim: '18:00',
          iniciado_em: '2026-11-12 16:00:00',
          encerrado_em: null,
        },
        agora,
      );
      expect(res).toBe('EM_ANDAMENTO');
    });

    it('retorna FINALIZADA quando aula aberta mas agora > hora_fim', () => {
      const agora = DateTime.fromISO(`${dataHoje}T18:01:00`, { zone: 'America/Maceio' });
      const res = model.calcularSituacaoAula(
        {
          data: dataHoje,
          hora_fim: '18:00',
          iniciado_em: '2026-11-12 16:00:00',
          encerrado_em: null,
        },
        agora,
      );
      expect(res).toBe('FINALIZADA');
    });

    it('lida com Date de JS em now e campos inválidos', () => {
      const jsDate = new Date('2026-11-12T17:30:00-03:00');
      const res = model.calcularSituacaoAula(
        {
          data: dataHoje,
          hora_fim: '18:00',
          iniciado_em: '2026-11-12 16:00:00',
        },
        jsDate,
      );
      expect(res).toBe('EM_ANDAMENTO');

      expect(
        model.calcularSituacaoAula(
          { data: 'invalida', hora_fim: 'xx', iniciado_em: '2026-11-12' },
          DateTime.invalid('motivo'),
        ),
      ).toBe('NAO_INICIADA');
    });
  });

  describe('findBlocoById', () => {
    it('retorna bloco encontrado ou null, com ou sem unidadeId', async () => {
      query
        .mockResolvedValueOnce([{ id: 10 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 10, unidade_id: 2 }]);
      await expect(model.findBlocoById(10)).resolves.toEqual({ id: 10 });
      await expect(model.findBlocoById(99)).resolves.toBeNull();
      await expect(model.findBlocoById(10, 2)).resolves.toEqual({ id: 10, unidade_id: 2 });
      expect(query.mock.calls[2][1]).toEqual([10, 2]);
    });
  });

  describe('iniciarAula', () => {
    const fixedNow = DateTime.fromISO('2026-11-12T14:00:00', { zone: 'America/Maceio' });

    it('retorna null quando bloco não é encontrado', async () => {
      connection.execute.mockResolvedValueOnce([[], []]);
      const res = await model.iniciarAula(10, 2, fixedNow);
      expect(res).toBeNull();
      expect(connection.rollback).toHaveBeenCalled();
    });

    it('rejeita com RESERVATION_NOT_APPROVED se reserva não estiver APROVADA', async () => {
      connection.execute.mockResolvedValueOnce([
        [{ id: 10, reserva_id: 1, ativo: 1, reserva_status: 'PENDENTE', data: '2026-11-12' }],
        [],
      ]);
      await expect(model.iniciarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'RESERVATION_NOT_APPROVED',
      });
      expect(connection.rollback).toHaveBeenCalled();
    });

    it('rejeita com BLOCK_INACTIVE se bloco estiver inativo', async () => {
      connection.execute.mockResolvedValueOnce([
        [{ id: 10, reserva_id: 1, ativo: 0, reserva_status: 'APROVADA', data: '2026-11-12' }],
        [],
      ]);
      await expect(model.iniciarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'BLOCK_INACTIVE',
      });
      expect(connection.rollback).toHaveBeenCalled();
    });

    it('rejeita com CLASS_DATE_MISMATCH se data do bloco não for hoje', async () => {
      connection.execute.mockResolvedValueOnce([
        [{ id: 10, reserva_id: 1, ativo: 1, reserva_status: 'APROVADA', data: '2026-11-15' }],
        [],
      ]);
      await expect(model.iniciarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'CLASS_DATE_MISMATCH',
      });
    });

    it('rejeita com CLASS_ALREADY_STARTED se já houver uso', async () => {
      connection.execute
        .mockResolvedValueOnce([
          [
            {
              id: 10,
              reserva_id: 1,
              laboratorio_id: 5,
              ativo: 1,
              reserva_status: 'APROVADA',
              data: '2026-11-12',
            },
          ],
          [],
        ])
        .mockResolvedValueOnce([[{ id: 100, iniciado_em: '2026-11-12 14:00:00' }], []]);

      await expect(model.iniciarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'CLASS_ALREADY_STARTED',
      });
    });

    it('inicia com sucesso quando tudo válido', async () => {
      connection.execute
        .mockResolvedValueOnce([
          [
            {
              id: 10,
              reserva_id: 1,
              laboratorio_id: 5,
              ativo: 1,
              reserva_status: 'APROVADA',
              data: '2026-11-12',
            },
          ],
          [],
        ])
        .mockResolvedValueOnce([[], []])
        .mockResolvedValueOnce([{ insertId: 1 }, []]);

      const res = await model.iniciarAula(10, 2, fixedNow);
      expect(res).toEqual({
        bloco_id: 10,
        reserva_id: 1,
        situacao_aula: 'EM_ANDAMENTO',
        iniciado_em: '2026-11-12 14:00:00',
      });
      expect(connection.commit).toHaveBeenCalled();
    });
  });

  describe('finalizarAula', () => {
    const fixedNow = DateTime.fromISO('2026-11-12T16:00:00', { zone: 'America/Maceio' });

    it('retorna null quando bloco não é encontrado', async () => {
      connection.execute.mockResolvedValueOnce([[], []]);
      const res = await model.finalizarAula(10, 2, fixedNow);
      expect(res).toBeNull();
      expect(connection.rollback).toHaveBeenCalled();
    });

    it('rejeita com CLASS_NOT_STARTED se uso não existe', async () => {
      connection.execute
        .mockResolvedValueOnce([[{ id: 10, reserva_id: 1, data: '2026-11-12' }], []])
        .mockResolvedValueOnce([[], []]);

      await expect(model.finalizarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'CLASS_NOT_STARTED',
      });
    });

    it('rejeita com CLASS_ALREADY_FINISHED se aula já foi finalizada', async () => {
      connection.execute
        .mockResolvedValueOnce([[{ id: 10, reserva_id: 1, data: '2026-11-12' }], []])
        .mockResolvedValueOnce([
          [{ id: 1, iniciado_em: '2026-11-12 14:00:00', encerrado_em: '2026-11-12 15:30:00' }],
          [],
        ]);

      await expect(model.finalizarAula(10, 2, fixedNow)).rejects.toMatchObject({
        code: 'CLASS_ALREADY_FINISHED',
      });
    });

    it('finaliza com sucesso', async () => {
      connection.execute
        .mockResolvedValueOnce([[{ id: 10, reserva_id: 1, data: '2026-11-12' }], []])
        .mockResolvedValueOnce([
          [{ id: 1, iniciado_em: '2026-11-12 14:00:00', encerrado_em: null }],
          [],
        ])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const res = await model.finalizarAula(10, 2, fixedNow);
      expect(res).toEqual({
        bloco_id: 10,
        reserva_id: 1,
        situacao_aula: 'FINALIZADA',
        encerrado_em: '2026-11-12 16:00:00',
      });
      expect(connection.commit).toHaveBeenCalled();
    });
  });
});
