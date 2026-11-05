import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { DASHBOARD_LABORATORIO_ROUTE } from '@/entities/laboratorio';
import { PERMISSOES, SessionProvider } from '@/entities/user';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { LoginPage } from '@/pages/login';
import { PainelDocentePage } from '@/pages/painel-docente';
import { PainelLaboratorioPage } from '@/pages/painel-laboratorio';
import { PainelTecnicoPage } from '@/pages/painel-tecnico';
import { RegisterPage } from '@/pages/register';
import { PainelRedirect, ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx';

function App() {
  return (
    <SessionProvider>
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
            <Route path="/login" element={<LoginPage />} />
            <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
            <Route path="/registrar" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/painel" element={<PainelRedirect />} />
          </Route>
          <Route element={<ProtectedRoute permissao={PERMISSOES.SOLICITAR_AGENDAMENTO} />}>
            <Route path="/painel/docente" element={<PainelDocentePage />} />
          </Route>
          <Route element={<ProtectedRoute permissao={PERMISSOES.VER_PAINEL_AO_VIVO} />}>
            <Route path="/painel/tecnico" element={<PainelTecnicoPage />} />
            <Route path={DASHBOARD_LABORATORIO_ROUTE} element={<PainelLaboratorioPage />} />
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
    </SessionProvider>
  );
}

export default App;
