import { jest } from '@jest/globals';
import { errorHandler } from '../../../src/middlewares/errorHandler.js';
import { createRes } from '../../helpers/factories.js';

const REQ = { method: 'POST', originalUrl: '/api/laboratorios' };

function run(err, { headersSent = false } = {}) {
  const res = createRes();
  res.headersSent = headersSent;
  const next = jest.fn();

  errorHandler(err, REQ, res, next);

  return { res, next };
}

function erroComStatus(status, message = 'detalhe interno') {
  const err = new Error(message);
  err.status = status;
  return err;
}

describe('errorHandler', () => {
  it('responde 500 genérico sem expor a mensagem interna', () => {
    const { res } = run(new Error('ER_ACCESS_DENIED: senha do banco errada'));

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Erro interno no servidor.' });
  });

  it('fora dos testes, registra o erro 500 com método e rota', () => {
    const ambiente = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const erro = new Error('falha');

    try {
      run(erro);
    } finally {
      process.env.NODE_ENV = ambiente;
    }

    expect(log).toHaveBeenCalledWith('[POST /api/laboratorios]', erro);
  });

  it('não registra erros 4xx do cliente', () => {
    const ambiente = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      run(erroComStatus(413));
    } finally {
      process.env.NODE_ENV = ambiente;
    }

    expect(log).not.toHaveBeenCalled();
  });

  it('responde 400 para JSON malformado', () => {
    const err = new SyntaxError('Unexpected token');
    err.status = 400;
    err.body = '{';

    const { res } = run(err);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'JSON malformado no corpo da requisição.' });
  });

  it.each([
    [413, 'Corpo da requisição muito grande.'],
    [415, 'Tipo de conteúdo não suportado.'],
    [400, 'Requisição inválida.'],
  ])('mantém o status %i do Express com mensagem de cliente', (status, mensagem) => {
    const { res } = run(erroComStatus(status));

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ error: mensagem });
  });

  it('aceita statusCode (formato do http-errors) além de status', () => {
    const err = new Error('x');
    err.statusCode = 413;

    expect(run(err).res.status).toHaveBeenCalledWith(413);
  });

  it.each([[200], [99], [600], ['413']])('trata status inválido %p como 500', (status) => {
    expect(run(erroComStatus(status)).res.status).toHaveBeenCalledWith(500);
  });

  it('repassa ao Express quando a resposta já começou a ser enviada', () => {
    const erro = new Error('falha no meio do envio');

    const { res, next } = run(erro, { headersSent: true });

    expect(next).toHaveBeenCalledWith(erro);
    expect(res.status).not.toHaveBeenCalled();
  });
});
