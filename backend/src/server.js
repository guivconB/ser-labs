import app from './app.js';
import './config/env.js';
import { iniciarNotificacoes } from './services/notificationService.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});

// Envia os emails das reservas que estão na fila (outbox).
iniciarNotificacoes();
