import { jest } from '@jest/globals';
import request from 'supertest';
import { mysqlError } from '../helpers/factories.js';

jest.unstable_mockModule('../../src/models/reservationModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  deleteById: jest.fn(),
}));

const reservationModel = await import('../../src/models/reservationModel.js');
const { default: app } = await import('../../src/app.js');

const reserva = {
  id: 21,
  docente_id: 3,
  laboratorio_id: 7,
  status: 'PENDENTE',
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  qtd_alunos: 25,
  observacao: null,
};

function blocoComAntecedencia(horas) {
  const inicio = new Date(Date.now() + horas * 60 * 60 * 1000);
  const fim = new Date(inicio.getTime() + 60 * 60 * 1000);
  const formatarData = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const formatarHora = (date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;

  return {
    data: formatarData(inicio),
    hora_inicio: formatarHora(inicio),
    hora_fim: formatarHora(fim),
  };
}

function silenciarLogDeErro() {
  return jest.spyOn(console, 'error').mockImplementation(() => {});
}

describe('API /api/reservations', () => {
  describe('POST /', () => {
    const criar = (body) => request(app).post('/api/reservations').send(body);
    const dadosValidos = {
      docente_id: 3,
      laboratorio_id: 7,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      qtd_alunos: 25,
      horarios: [blocoComAntecedencia(96)],
    };

    it('cria uma reserva e retorna o registro', async () => {
      reservationModel.create.mockResolvedValue(reserva);

      const response = await criar(dadosValidos).expect(201);

      expect(response.body).toEqual({
        message: 'Reserva criada com sucesso',
        data: reserva,
      });
      expect(reservationModel.create).toHaveBeenCalledWith(
        expect.objectContaining(dadosValidos),
      );
    });

    it('mantém a rota antiga POST /api/reservation/reservation', async () => {
      reservationModel.create.mockResolvedValue(reserva);

      await request(app).post('/api/reservation/reservation').send(dadosValidos).expect(201);
    });

    it.each([
      ['sem corpo', undefined],
      ['sem docente', { ...dadosValidos, docente_id: undefined }],
      ['com docente inválido', { ...dadosValidos, docente_id: 'x' }],
      ['sem laboratório', { ...dadosValidos, laboratorio_id: undefined }],
      ['sem curso', { ...dadosValidos, curso: '' }],
      ['sem disciplina', { ...dadosValidos, disciplina: '' }],
      ['com quantidade inválida', { ...dadosValidos, qtd_alunos: 0 }],
      ['sem horários', { ...dadosValidos, horarios: undefined }],
      ['sem antecedência mínima', { ...dadosValidos, horarios: [blocoComAntecedencia(71)] }],
    ])('responde 400 para requisição %s', async (_cenario, body) => {
      await criar(body).expect(400);

      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    it('responde 400 quando docente ou laboratório não existe', async () => {
      reservationModel.create.mockRejectedValue(mysqlError('ER_NO_REFERENCED_ROW_2'));

      await criar(dadosValidos).expect(400);
    });

    it('responde 409 quando o laboratório já está reservado em horário sobreposto', async () => {
      const error = new Error('O laboratório já possui uma reserva neste horário');
      error.code = 'RESERVATION_TIME_CONFLICT';
      reservationModel.create.mockRejectedValue(error);

      const response = await criar(dadosValidos).expect(409);

      expect(response.body).toEqual({ error: error.message });
    });

    it('responde 500 quando a persistência falha', async () => {
      silenciarLogDeErro();
      reservationModel.create.mockRejectedValue(new Error('boom'));

      await criar(dadosValidos).expect(500);
    });
  });

  describe('GET /', () => {
    it('retorna a lista de reservas', async () => {
      reservationModel.findAll.mockResolvedValue([reserva]);

      const response = await request(app).get('/api/reservations').expect(200);

      expect(response.body.data).toEqual([reserva]);
    });

    it('responde 500 quando o banco falha', async () => {
      silenciarLogDeErro();
      reservationModel.findAll.mockRejectedValue(new Error('boom'));

      await request(app).get('/api/reservations').expect(500);
    });
  });

  describe('GET /:id', () => {
    it('busca uma reserva por id', async () => {
      reservationModel.findById.mockResolvedValue(reserva);

      const response = await request(app).get('/api/reservations/21').expect(200);

      expect(response.body.data).toEqual(reserva);
      expect(reservationModel.findById).toHaveBeenCalledWith(21);
    });

    it.each(['abc', '0', '-1', '1.5', '9007199254740993'])(
      'responde 400 para o id "%s"',
      async (id) => {
        await request(app).get(`/api/reservations/${id}`).expect(400);

        expect(reservationModel.findById).not.toHaveBeenCalled();
      },
    );

    it('responde 404 quando a reserva não existe', async () => {
      reservationModel.findById.mockResolvedValue(null);

      await request(app).get('/api/reservations/999').expect(404);
    });
  });

  describe('DELETE /:id', () => {
    it('exclui a reserva', async () => {
      reservationModel.deleteById.mockResolvedValue(true);

      const response = await request(app).delete('/api/reservations/21').expect(200);

      expect(response.body).toEqual({ message: 'Reserva excluída com sucesso' });
      expect(reservationModel.deleteById).toHaveBeenCalledWith(21);
    });

    it('responde 400 para id inválido', async () => {
      await request(app).delete('/api/reservations/abc').expect(400);

      expect(reservationModel.deleteById).not.toHaveBeenCalled();
    });

    it('responde 404 quando a reserva não existe', async () => {
      reservationModel.deleteById.mockResolvedValue(false);

      await request(app).delete('/api/reservations/999').expect(404);
    });

    it('responde 409 quando existem registros vinculados', async () => {
      reservationModel.deleteById.mockRejectedValue(mysqlError('ER_ROW_IS_REFERENCED_2'));

      await request(app).delete('/api/reservations/21').expect(409);
    });
  });
});
