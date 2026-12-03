import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swaggerConfig.js';
import helloRoute from './routes/hello.routes.js';
import healthRoutes from './routes/healthRoutes.js';
import userRoutes from './routes/userRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import laboratorioRoutes from './routes/laboratorioRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';
import turmaRoutes from './routes/turmaRoutes.js';
import relatorioRoutes from './routes/relatorioRoutes.js';
import reservaBlocoRoutes from './routes/reservaBlocoRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import lgpdRoutes from './routes/lgpdRoutes.js';
import unidadeRoutes from './routes/unidadeRoutes.js';
import instituicaoRoutes from './routes/instituicaoRoutes.js';
import trocaRoutes from './routes/trocaRoutes.js';
import equipamentoRoutes from './routes/equipamentoRoutes.js';
import notificacaoRoutes from './routes/notificacaoRoutes.js';
import auditoriaRoutes from './routes/auditoriaRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';

export function buildCorsOptions(corsOrigin = process.env.CORS_ORIGIN) {
  const trimmed = typeof corsOrigin === 'string' ? corsOrigin.trim() : '';
  if (!trimmed || trimmed === '*') {
    return undefined;
  }
  const allowed = trimmed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    origin: allowed.length === 1 ? allowed[0] : allowed,
  };
}

const app = express();

app.use((req, res, next) => cors(buildCorsOptions())(req, res, next));
app.use(express.json());

// Swagger Documentation Route
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Base routes for testing and healthcheck
app.use('/api/hello', helloRoute);
app.use('/api/health', healthRoutes);

app.use('/api/users', userRoutes);
app.use('/api/areas', areaRoutes);
app.use('/api/laboratorios', laboratorioRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/reserva-blocos', reservaBlocoRoutes);
app.use('/api/feedbacks', feedbackRoutes);
app.use('/api/turmas', turmaRoutes);
app.use('/api/relatorios', relatorioRoutes);
app.use('/api/lgpd', lgpdRoutes);
app.use('/api/unidades', unidadeRoutes);
app.use('/api/instituicoes', instituicaoRoutes);
app.use('/api/trocas', trocaRoutes);
app.use('/api/equipamentos', equipamentoRoutes);
app.use('/api/notificacoes', notificacaoRoutes);
app.use('/api/auditoria', auditoriaRoutes);

// Rota inexistente: responde em JSON, no mesmo formato de erro do resto da API.
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

// Tratamento central de erros (veja middlewares/errorHandler.js).
app.use(errorHandler);

export default app;
