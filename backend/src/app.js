import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swaggerConfig.js';
import helloRoute from './routes/hello.routes.js';
import userRoutes from './routes/userRoutes.js';


const app = express();

app.use(cors());
app.use(express.json());



app.use('/api/users', userRoutes);

app.use('/api/adms', admRoutes);

// Swagger Documentation Route
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Base route for testing
app.use('/api/hello', helloRoute);

export default app;
