import { useContext } from 'react';
import { SessionContext } from './SessionContext.js';

// Dados do usuário logado: { user, token, isAuthenticated, signIn, signOut }
export function useSession() {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useSession precisa estar dentro de <SessionProvider>.');
  }

  return context;
}
