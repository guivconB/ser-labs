import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

// Requisições HTTP reais contra o app Express; só a persistência é substituída.
// Quem pode chamar cada rota está na matriz (permissoes.api.test.js); aqui fica o comportamento.
jest.unstable_mockModule('../../src/models/turmaModel.js', () => ({
  findMine: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  findById: jest.fn(),
  remove: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findById: jest.fn(),
}));

const turmaModel = await import('../../src/models/turmaModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };

const turmaValida = {
  docente_id: 3,
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  periodo: '2026.2',
  turma: 'A',
  qtd_alunos: 25,
  turno: 'NOITE',
};

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    perfil: { 1: 'COORDENACAO', 2: 'TECNICO', 3: 'DOCENTE' }[id],
    ativo: 1,
    must_change_password: 0,
  }));
  userModel.findById.mockImplementation(async (id) =>
    id === 3 ? { id: 3, perfil: 'DOCENTE' } : id === 2 ? { id: 2, perfil: 'TECNICO' } : null,
  );
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

const comoCoordenacao = (req) => req.set('Authorization', bearer(COORDENACAO));

describe('API /api/turmas', () => {
  describe('GET /minhas', () => {
    it('lista só as turmas do Docente logado, ignorando qualquer docente_id da URL', async () => {
      turmaModel.findMine.mockResolvedValue([{ id: 1, docente_id: 3 }]);

      const res = await request(app)
        .get('/api/turmas/minhas?docente_id=99')
        .set('Authorization', bearer(DOCENTE))
        .expect(200);

      expect(res.body).toEqual({ data: [{ id: 1, docente_id: 3 }] });
      expect(turmaModel.findMine).toHaveBeenCalledWith(3, 1);
    });
  });

  describe('GET /', () => {
    it('lista todas as turmas para a Coordenação', async () => {
      turmaModel.findAll.mockResolvedValue([{ id: 1 }, { id: 2 }]);

      const res = await comoCoordenacao(request(app).get('/api/turmas')).expect(200);

      expect(res.body.data).toHaveLength(2);
    });
  });

  describe('POST /', () => {
    it('cria a turma (201), já ativa, com os textos limpos', async () => {
      turmaModel.create.mockImplementation(async (data) => ({ id: 10, ...data }));

      const res = await comoCoordenacao(request(app).post('/api/turmas'))
        .send({ ...turmaValida, curso: '  Enfermagem  ', ativo: false })
        .expect(201);

      expect(res.body.data).toMatchObject({ id: 10, curso: 'Enfermagem', ativo: true });
      expect(turmaModel.create).toHaveBeenCalledTimes(1);
    });

    it.each([
      [{ ...turmaValida, curso: '' }, /curso/],
      [{ ...turmaValida, curso: 123 }, /curso deve ser um texto/],
      [{ ...turmaValida, disciplina: { a: 1 } }, /disciplina deve ser um texto/],
      [{ ...turmaValida, curso: 'x'.repeat(121) }, /no máximo 120/],
      [{ ...turmaValida, qtd_alunos: 0 }, /qtd_alunos/],
      [{ ...turmaValida, qtd_alunos: 70_000 }, /qtd_alunos/],
      [{ ...turmaValida, docente_id: 'abc' }, /docente_id/],
      [{ ...turmaValida, turno: 'MADRUGADA' }, /turno/],
    ])('responde 400 sem gravar com corpo inválido (%#)', async (corpo, mensagem) => {
      const res = await comoCoordenacao(request(app).post('/api/turmas')).send(corpo).expect(400);

      expect(res.body.error).toMatch(mensagem);
      expect(turmaModel.create).not.toHaveBeenCalled();
    });

    it('responde 400 quando o corpo é um array', async () => {
      await comoCoordenacao(request(app).post('/api/turmas')).send([turmaValida]).expect(400);
      expect(turmaModel.create).not.toHaveBeenCalled();
    });

    it.each([
      ['não existe', 99],
      ['não é Docente', 2],
    ])('responde 400 quando o docente_id %s', async (_caso, docenteId) => {
      const res = await comoCoordenacao(request(app).post('/api/turmas'))
        .send({ ...turmaValida, docente_id: docenteId })
        .expect(400);

      expect(res.body.error).toMatch(/Docente existente/);
      expect(turmaModel.create).not.toHaveBeenCalled();
    });

    it('falha do banco vira 500 sem vazar detalhes', async () => {
      turmaModel.create.mockRejectedValue(new Error("ER_DUP_ENTRY: Duplicate entry 'x'"));

      const res = await comoCoordenacao(request(app).post('/api/turmas'))
        .send(turmaValida)
        .expect(500);

      expect(JSON.stringify(res.body)).not.toMatch(/ER_DUP_ENTRY|Duplicate|stack/);
    });
  });

  describe('PUT /:id', () => {
    it('atualiza a turma e mantém o ativo atual quando ele não vem no corpo', async () => {
      turmaModel.findById.mockResolvedValue({ id: 5, ativo: 0 });
      turmaModel.update.mockImplementation(async (id, data) => ({ id, ...data }));

      const res = await comoCoordenacao(request(app).put('/api/turmas/5'))
        .send(turmaValida)
        .expect(200);

      expect(res.body.data).toMatchObject({ id: 5, ativo: 0 });
      expect(turmaModel.update).toHaveBeenCalledWith(5, expect.objectContaining({ ativo: 0 }));
    });

    it('responde 404 quando a turma não existe', async () => {
      turmaModel.findById.mockResolvedValue(null);

      await comoCoordenacao(request(app).put('/api/turmas/999')).send(turmaValida).expect(404);
      expect(turmaModel.update).not.toHaveBeenCalled();
    });

    it.each(['abc', '0', '-3', '1.5'])('responde 400 com ID "%s"', async (id) => {
      const res = await comoCoordenacao(request(app).put(`/api/turmas/${id}`))
        .send(turmaValida)
        .expect(400);

      expect(res.body.error).toBe('ID da turma inválido');
      expect(turmaModel.findById).not.toHaveBeenCalled();
      expect(turmaModel.update).not.toHaveBeenCalled();
    });

    it('valida o corpo também na edição', async () => {
      await comoCoordenacao(request(app).put('/api/turmas/5'))
        .send({ ...turmaValida, ativo: 'sim' })
        .expect(400);
      expect(turmaModel.update).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /:id', () => {
    it('remove a turma', async () => {
      turmaModel.remove.mockResolvedValue(true);

      await comoCoordenacao(request(app).delete('/api/turmas/5')).expect(200);
      expect(turmaModel.remove).toHaveBeenCalledWith(5, 1);
    });

    it('responde 404 quando a turma não existe', async () => {
      turmaModel.remove.mockResolvedValue(false);

      await comoCoordenacao(request(app).delete('/api/turmas/5')).expect(404);
    });

    it.each(['abc', '0', '-1'])('responde 400 com ID "%s" sem tocar no banco', async (id) => {
      await comoCoordenacao(request(app).delete(`/api/turmas/${id}`)).expect(400);
      expect(turmaModel.remove).not.toHaveBeenCalled();
    });
  });
});
