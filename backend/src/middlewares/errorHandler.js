// Tratamento central de erros (registrado por último no app.js). Precisa dos 4 parâmetros
// para o Express reconhecê-lo. Chega aqui todo erro inesperado: o Express 5 encaminha sozinho as
// promises rejeitadas dos controllers async, e quem trata erros esperados (ex.: duplicidade)
// chama next(error) no resto.

// Erros de cliente que o próprio Express (body-parser) gera antes de chegar nos controllers.
const MENSAGENS_DE_CLIENTE = {
  413: 'Corpo da requisição muito grande.',
  415: 'Tipo de conteúdo não suportado.',
};

function statusDoErro(err) {
  const status = err.status ?? err.statusCode;
  return Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
}

export function errorHandler(err, req, res, next) {
  // A resposta já começou a ser enviada: só o handler padrão do Express consegue encerrar.
  if (res.headersSent) {
    return next(err);
  }

  // Corpo da requisição com JSON inválido (lançado pelo express.json()).
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON malformado no corpo da requisição.' });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'O arquivo PAP deve ter no máximo 5 MB' });
  }
  if (err?.code === 'LIMIT_UNEXPECTED_FILE' || err?.message === 'Unexpected field') {
    return res.status(400).json({ error: 'Campo de arquivo PAP inválido' });
  }
  if (err?.name === 'MulterError' || err?.message === 'File type not allowed') {
    return res.status(400).json({ error: 'PAP deve ser um arquivo JPG, PNG ou PDF' });
  }

  const status = statusDoErro(err);

  if (status < 500) {
    return res
      .status(status)
      .json({ error: MENSAGENS_DE_CLIENTE[status] ?? 'Requisição inválida.' });
  }

  // Nunca expõe a stack trace ou a mensagem interna para o cliente; o log leva a rota
  // para dar para rastrear de onde o erro veio.
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  return res.status(status).json({ error: 'Erro interno no servidor.' });
}
