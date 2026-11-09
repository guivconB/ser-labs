import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { PERMISSOES, SessionProvider } from '@/entities/user';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { LoginPage } from '@/pages/login';
import { PainelDocentePage } from '@/pages/painel-docente';
import { PainelLaboratorioPage } from '@/pages/painel-laboratorio';
import { PainelTecnicoPage } from '@/pages/painel-tecnico';
import { RegisterPage } from '@/pages/register';
import { ROUTES } from '@/shared/config/routes.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { PainelRedirect, ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx';

function App() {
  return (
    <SessionProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* A tela de Intro (A2) vai substituir esta página inicial provisória */}
            <Route
              path="/"
              element={
                <div style={{ padding: '2rem' }}>
                  <h1>SERLabs - Frontend</h1>
                  <p>O setup base com React Router DOM está funcionando perfeitamente!</p>
                  <p>Em breve, adicionaremos aqui as páginas de Login e Calendário.</p>
                </div>
              }
            />

            <Route element={<PublicOnlyRoute />}>
              <Route path={ROUTES.LOGIN} element={<LoginPage />} />
              <Route path={ROUTES.ESQUECI_SENHA} element={<ForgotPasswordPage />} />
              <Route path={ROUTES.REGISTRAR} element={<RegisterPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path={ROUTES.PAINEL} element={<PainelRedirect />} />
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
