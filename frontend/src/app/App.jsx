import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { PERMISSOES, SessionProvider } from '@/entities/user';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { IntroPage } from '@/pages/intro';
import { PrivacidadePage, TermosPage } from '@/pages/legal';
import { LoginPage } from '@/pages/login';
import { MinhaContaPage } from '@/pages/minha-conta';
import { NaoEncontradaPage } from '@/pages/nao-encontrada';
import { PainelDocentePage } from '@/pages/painel-docente';
import { PainelLaboratorioPage } from '@/pages/painel-laboratorio';
import { PainelTecnicoPage } from '@/pages/painel-tecnico';
import { RedefinirSenhaPage } from '@/pages/redefinir-senha';
import { SemPermissaoPage } from '@/pages/sem-permissao';
import { TrocarSenhaPage } from '@/pages/trocar-senha';
import { ROUTES } from '@/shared/config/routes.js';
import { AccessibilityWidget } from '@/shared/ui/AccessibilityWidget';
import { ToastProvider } from '@/shared/ui/Toast';
import { CookieBanner } from '@/widgets/cookie-banner';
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

            <Route path={ROUTES.POLITICA_PRIVACIDADE} element={<PrivacidadePage />} />
            <Route path={ROUTES.TERMOS_USO} element={<TermosPage />} />
            <Route path={ROUTES.SEM_PERMISSAO} element={<SemPermissaoPage />} />
            <Route path="*" element={<NaoEncontradaPage />} />
          </Routes>
          <AccessibilityWidget />
          <CookieBanner />
        </BrowserRouter>
      </ToastProvider>
    </SessionProvider>
  );
}

export default App;
