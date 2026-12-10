import app from './app.js';
import './config/env.js';
import { iniciarNotificacoes } from './services/notificationService.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});

// Envia os emails das reservas que estão na fila (outbox).
// Em múltiplas réplicas HTTP, RUN_NOTIFICATIONS_WORKER=false desliga o worker na API.
const runWorker = process.env.RUN_NOTIFICATIONS_WORKER;
if (runWorker === undefined || !['false', '0'].includes(String(runWorker).trim().toLowerCase())) {
  iniciarNotificacoes();
}
