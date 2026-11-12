import { Footer } from '@/shared/ui/Footer';
import { Logo } from '@/shared/ui/Logo';
import './AuthLayout.css';

export function AuthLayout({ children }) {
  return (
    <main className="auth-layout">
      {children}
      <Logo className="auth-layout__logo" />
      <Footer className="auth-layout__footer" />
    </main>
  );
}
