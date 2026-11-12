import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swaggerConfig.js';
import helloRoute from './routes/hello.routes.js';
import userRoutes from './routes/userRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import laboratorioRoutes from './routes/laboratorioRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';
import turmaRoutes from './routes/turmaRoutes.js';
import relatorioRoutes from './routes/relatorioRoutes.js';
import reservaBlocoRoutes from './routes/reservaBlocoRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import lgpdRoutes from './routes/lgpdRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';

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
app.use('/api/reserva-blocos', reservaBlocoRoutes);
app.use('/api/feedbacks', feedbackRoutes);
app.use('/api/turmas', turmaRoutes);
app.use('/api/relatorios', relatorioRoutes);
app.use('/api/lgpd', lgpdRoutes);

// Rota inexistente: responde em JSON, no mesmo formato de erro do resto da API.
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

// Tratamento central de erros (veja middlewares/errorHandler.js).
app.use(errorHandler);

export default app;
