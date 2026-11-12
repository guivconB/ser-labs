import { renderLayout } from './layout.js';
import redefinirSenha from './templates/redefinirSenha.js';
import reservaAprovada from './templates/reservaAprovada.js';
import reservaCancelada from './templates/reservaCancelada.js';
import reservaRecebida from './templates/reservaRecebida.js';
import reservaRejeitada from './templates/reservaRejeitada.js';
import senhaAlterada from './templates/senhaAlterada.js';

// Registro dos modelos de email. Para criar um email novo:
//   1. crie um arquivo em templates/ que recebe os dados e devolve o conteúdo
//      (assunto, titulo, paragrafos...; o formato está descrito no layout.js);
//   2. registre-o aqui com um nome;
//   3. envie com enviarEmail/dispararEmail({ para, tipo: '<nome>', dados }).
const MODELOS = {
  'reserva-recebida': reservaRecebida,
  'reserva-aprovada': reservaAprovada,
  'reserva-rejeitada': reservaRejeitada,
  'reserva-cancelada': reservaCancelada,
  'redefinir-senha': redefinirSenha,
  'senha-alterada': senhaAlterada,
};

export const TIPOS_DE_EMAIL = Object.freeze(Object.keys(MODELOS));

// Devolve { assunto, html, texto } prontos para envio.
export function renderEmail(tipo, dados = {}) {
  if (!Object.hasOwn(MODELOS, tipo)) {
    throw new Error(`Modelo de email desconhecido: ${tipo}`);
  }

  return renderLayout(MODELOS[tipo](dados));
}
