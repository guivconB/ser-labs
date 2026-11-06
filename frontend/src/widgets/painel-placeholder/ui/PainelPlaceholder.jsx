import { PERFIL_LABEL, PERMISSAO_LABEL, getPermissions, useSession } from '@/entities/user';
import { Card } from '@/shared/ui/Card';
import { AppShell } from '@/widgets/app-shell';
import './PainelPlaceholder.css';

// Tela de transição usando o novo AppShell (Bloco B) para perfis cujos blocos específicos (D e E) ainda estão em construção.
export function PainelPlaceholder({ titulo, children }) {
  const { user } = useSession();

  return (
    <AppShell titulo={titulo}>
      <Card className="painel-placeholder__card">
        <p className="painel-placeholder__title">{titulo}</p>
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
    </AppShell>
  );
}
