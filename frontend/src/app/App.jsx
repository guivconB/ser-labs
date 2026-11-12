import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { PERMISSOES, SessionProvider } from '@/entities/user';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { IntroPage } from '@/pages/intro';
import { LoginPage } from '@/pages/login';
import { MinhaContaPage } from '@/pages/minha-conta';
import { PainelDocentePage } from '@/pages/painel-docente';
import { PainelLaboratorioPage } from '@/pages/painel-laboratorio';
import { PainelTecnicoPage } from '@/pages/painel-tecnico';
import { RedefinirSenhaPage } from '@/pages/redefinir-senha';
import { TrocarSenhaPage } from '@/pages/trocar-senha';
import { ROUTES } from '@/shared/config/routes.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { PainelRedirect, ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx';

function App() {
  return (
    <SessionProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path={ROUTES.INTRO} element={<IntroPage />} />
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route path={ROUTES.ESQUECI_SENHA} element={<ForgotPasswordPage />} />
            </Route>

            {/* Fora do PublicOnlyRoute: o link do email precisa abrir mesmo com alguém logado */}
            <Route path={ROUTES.REDEFINIR_SENHA} element={<RedefinirSenhaPage />} />

            <Route element={<ProtectedRoute allowPendingPassword />}>
              <Route path={ROUTES.TROCAR_SENHA} element={<TrocarSenhaPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path={ROUTES.PAINEL} element={<PainelRedirect />} />
              <Route path={ROUTES.MINHA_CONTA} element={<MinhaContaPage />} />
            </Route>
            <Route element={<ProtectedRoute permissao={PERMISSOES.SOLICITAR_AGENDAMENTO} />}>
              <Route path={ROUTES.PAINEL_DOCENTE} element={<PainelDocentePage />} />
            </Route>
            <Route element={<ProtectedRoute permissao={PERMISSOES.VER_PAINEL_AO_VIVO} />}>
              <Route path={ROUTES.PAINEL_TECNICO} element={<PainelTecnicoPage />} />
            </Route>
            {/* Mesma permissão da aba "Laboratórios", que é quem leva até esta tela */}
            <Route element={<ProtectedRoute permissao={PERMISSOES.GERENCIAR_LABORATORIOS} />}>
              <Route path={ROUTES.DASHBOARD_LABORATORIO} element={<PainelLaboratorioPage />} />
            </Route>

            <Route
              path="*"
              element={
                <div style={{ padding: '2rem' }}>
                  <h1>404 - Página não encontrada</h1>
                </div>
              }
            />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </SessionProvider>
  );
}

export default App;
