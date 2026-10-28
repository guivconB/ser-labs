import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swaggerConfig.js';
import helloRoute from './routes/hello.routes.js';
import userRoutes from './routes/userRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import laboratorioRoutes from './routes/laboratorioRoutes.js';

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

export default app;
