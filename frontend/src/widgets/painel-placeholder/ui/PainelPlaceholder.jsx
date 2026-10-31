import { PERFIL_LABEL, PERMISSAO_LABEL, getPermissions, useSession } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Logo } from '@/shared/ui/Logo';
import './PainelPlaceholder.css';

// Tela provisória: confirma login, perfil e permissões até o dashboard (blocos B, C e D) existir.
export function PainelPlaceholder({ titulo, children }) {
  const { user, signOut } = useSession();

  return (
    <main className="painel-placeholder">
      <header className="painel-placeholder__header">
        <Logo className="painel-placeholder__logo" />
        <Button onClick={signOut}>Sair</Button>
      </header>

      <Card className="painel-placeholder__card">
        <h1 className="painel-placeholder__title">{titulo}</h1>
        <p className="painel-placeholder__user">
          Olá, <strong>{user.nome}</strong> · {PERFIL_LABEL[user.perfil] ?? user.perfil}
        </p>

        <h2 className="painel-placeholder__subtitle">O que você pode acessar</h2>
        <ul className="painel-placeholder__list">
          {getPermissions(user.perfil).map((permissao) => (
            <li key={permissao}>{PERMISSAO_LABEL[permissao] ?? permissao}</li>
          ))}
        </ul>

        {children}
      </Card>
    </main>
  );
}
