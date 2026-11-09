import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swaggerConfig.js';
import helloRoute from './routes/hello.routes.js';
import userRoutes from './routes/userRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import laboratorioRoutes from './routes/laboratorioRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Swagger Documentation Route
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Base route for testing
app.use('/api/hello', helloRoute);

app.use('/api/users', userRoutes);
app.use('/api/areas', areaRoutes);
app.use('/api/laboratorios', laboratorioRoutes);
app.use('/api/reservations', reservationRoutes);

// Rota inexistente: responde em JSON, no mesmo formato de erro do resto da API.
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

// Tratamento central de erros. Precisa dos 4 parâmetros para o Express reconhecê-lo.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Corpo da requisição com JSON inválido (lançado pelo express.json()).
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON malformado no corpo da requisição.' });
  }

  // Nunca expõe a stack trace ou a mensagem interna para o cliente.
  if (process.env.NODE_ENV !== 'test') console.error(err);
  return res.status(err.status || 500).json({ error: 'Erro interno no servidor.' });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

export default app;
