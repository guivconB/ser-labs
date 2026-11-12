import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/services/reservaBlocoServices.js', () => ({
  isValidBlocoId: jest.fn(),
  iniciarAula: jest.fn(),
  finalizarAula: jest.fn(),
}));

const service = await import('../../../src/services/reservaBlocoServices.js');
const controller = await import('../../../src/controllers/reservaBlocoController.js');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('reservaBlocoController (unit)', () => {
  let next;

  beforeEach(() => {
    next = jest.fn();
  });

  describe('iniciar', () => {
    it('responde 400 se id do bloco inválido', async () => {
      service.isValidBlocoId.mockReturnValue(false);
      const req = { params: { id: 'abc' }, user: { id: 2 } };
      const res = mockRes();

      await controller.iniciar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'ID do bloco inválido' });
    });

    it('responde 200 com mensagem e data em caso de sucesso', async () => {
      service.isValidBlocoId.mockReturnValue(true);
      const data = { bloco_id: 10, situacao_aula: 'EM_ANDAMENTO' };
      service.iniciarAula.mockResolvedValueOnce(data);
      const req = { params: { id: '10' }, user: { id: 2 } };
      const res = mockRes();

      await controller.iniciar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Aula iniciada com sucesso',
        data,
      });
    });

    it('mapeia erros de negócio para códigos 404 e 409', async () => {
      service.isValidBlocoId.mockReturnValue(true);

      const errNotFound = new Error('Não encontrado');
      errNotFound.code = 'BLOCK_NOT_FOUND';
      service.iniciarAula.mockRejectedValueOnce(errNotFound);
      const res404 = mockRes();
      await controller.iniciar({ params: { id: '10' }, user: { id: 2 } }, res404, next);
      expect(res404.status).toHaveBeenCalledWith(404);

      const errNotToday = new Error('Fora de hoje');
      errNotToday.code = 'CLASS_DATE_MISMATCH';
      service.iniciarAula.mockRejectedValueOnce(errNotToday);
      const res409 = mockRes();
      await controller.iniciar({ params: { id: '10' }, user: { id: 2 } }, res409, next);
      expect(res409.status).toHaveBeenCalledWith(409);
    });

    it('encaminha erro inesperado para next', async () => {
      service.isValidBlocoId.mockReturnValue(true);
      const unexpected = new Error('Falha no banco');
      service.iniciarAula.mockRejectedValueOnce(unexpected);
      const res = mockRes();
      await controller.iniciar({ params: { id: '10' }, user: { id: 2 } }, res, next);
      expect(next).toHaveBeenCalledWith(unexpected);
    });
  });

  describe('finalizar', () => {
    it('responde 400 se id do bloco inválido', async () => {
      service.isValidBlocoId.mockReturnValue(false);
      const req = { params: { id: '0' }, user: { id: 2 } };
      const res = mockRes();

      await controller.finalizar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'ID do bloco inválido' });
    });

    it('responde 200 com mensagem e data em caso de sucesso', async () => {
      service.isValidBlocoId.mockReturnValue(true);
      const data = { bloco_id: 10, situacao_aula: 'FINALIZADA' };
      service.finalizarAula.mockResolvedValueOnce(data);
      const req = { params: { id: '10' }, user: { id: 2 } };
      const res = mockRes();

      await controller.finalizar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Aula finalizada com sucesso',
        data,
      });
    });

    it('mapeia erros de negócio para códigos 409', async () => {
      service.isValidBlocoId.mockReturnValue(true);
      const errNotStarted = new Error('Não iniciada');
      errNotStarted.code = 'CLASS_NOT_STARTED';
      service.finalizarAula.mockRejectedValueOnce(errNotStarted);
      const res = mockRes();

      await controller.finalizar({ params: { id: '10' }, user: { id: 2 } }, res, next);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('encaminha erro inesperado para next', async () => {
      service.isValidBlocoId.mockReturnValue(true);
      const unexpected = new Error('Erro 500');
      service.finalizarAula.mockRejectedValueOnce(unexpected);
      const res = mockRes();

      await controller.finalizar({ params: { id: '10' }, user: { id: 2 } }, res, next);
      expect(next).toHaveBeenCalledWith(unexpected);
    });
  });
});
