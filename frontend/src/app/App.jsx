import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { PERMISSOES, SessionProvider } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { AccessibilityWidget } from '@/shared/ui/AccessibilityWidget';
import { DEFAULT_LOADING_DELAY_MS, DelayedLoadingScreen } from '@/shared/ui/LoadingScreen';
import { ToastProvider } from '@/shared/ui/Toast';
import { VLibrasCloseButton } from '@/shared/ui/VLibrasCloseButton';
import { CookieBanner } from '@/widgets/cookie-banner';
import { BootSplash, DEFAULT_BOOT_SPLASH_MS } from './BootSplash';
import { PainelRedirect, ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx';
import { RouteErrorBoundary } from './routes/RouteErrorBoundary.jsx';

const ForgotPasswordPage = lazy(() =>
  import('@/pages/forgot-password').then((module) => ({ default: module.ForgotPasswordPage })),
);
const IntroPage = lazy(() =>
  import('@/pages/intro').then((module) => ({ default: module.IntroPage })),
);
const PrivacidadePage = lazy(() =>
  import('@/pages/legal').then((module) => ({ default: module.PrivacidadePage })),
);
const TermosPage = lazy(() =>
  import('@/pages/legal').then((module) => ({ default: module.TermosPage })),
);
const LoginPage = lazy(() =>
  import('@/pages/login').then((module) => ({ default: module.LoginPage })),
);
const MinhaContaPage = lazy(() =>
  import('@/pages/minha-conta').then((module) => ({ default: module.MinhaContaPage })),
);
const NaoEncontradaPage = lazy(() =>
  import('@/pages/nao-encontrada').then((module) => ({ default: module.NaoEncontradaPage })),
);
const PainelDocentePage = lazy(() =>
  import('@/pages/painel-docente').then((module) => ({ default: module.PainelDocentePage })),
);
const PainelLaboratorioPage = lazy(() =>
  import('@/pages/painel-laboratorio').then((module) => ({
    default: module.PainelLaboratorioPage,
  })),
);
const PainelTecnicoPage = lazy(() =>
  import('@/pages/painel-tecnico').then((module) => ({ default: module.PainelTecnicoPage })),
);
const RedefinirSenhaPage = lazy(() =>
  import('@/pages/redefinir-senha').then((module) => ({ default: module.RedefinirSenhaPage })),
);
const SemPermissaoPage = lazy(() =>
  import('@/pages/sem-permissao').then((module) => ({ default: module.SemPermissaoPage })),
);
const TrocarSenhaPage = lazy(() =>
  import('@/pages/trocar-senha').then((module) => ({ default: module.TrocarSenhaPage })),
);

// Ao abrir o sistema, o BootSplash mostra a logo animada por um tempo mínimo e some com
// fade; as rotas carregam por baixo ao mesmo tempo. Depois disso, o Loading só volta como
// fallback do Suspense se o arquivo de uma página lazy demorar mais de 300 ms. Se esse
// arquivo não carregar (por exemplo, logo depois de um deploy), o RouteErrorBoundary
// mostra a tela de erro com o botão para recarregar, em vez de deixar a tela em branco.
function App({
  loadingDelayMs = DEFAULT_LOADING_DELAY_MS,
  bootSplashMs = DEFAULT_BOOT_SPLASH_MS,
} = {}) {
  return (
    <SessionProvider>
      <ToastProvider>
        <BrowserRouter>
          <RouteErrorBoundary>
            <Suspense fallback={<DelayedLoadingScreen delayMs={loadingDelayMs} />}>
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
                <Route element={<ProtectedRoute permissao={PERMISSOES.VER_PROPRIO_HISTORICO} />}>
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
            </Suspense>
          </RouteErrorBoundary>
          <AccessibilityWidget />
          <VLibrasCloseButton />
          <CookieBanner />
          <BootSplash durationMs={bootSplashMs} />
        </BrowserRouter>
      </ToastProvider>
    </SessionProvider>
  );
}

export default App;
