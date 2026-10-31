import { Logo } from '@/shared/ui/Logo';
import './AuthLayout.css';

export function AuthLayout({ children }) {
  return (
    <main className="auth-layout">
      {children}
      <Logo className="auth-layout__logo" />
    </main>
  );
}
