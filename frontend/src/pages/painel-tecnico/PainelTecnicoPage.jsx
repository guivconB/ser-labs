import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSession } from '@/entities/user';
import { GradeLaboratorios } from '@/widgets/grade-laboratorios';
import { PainelAoVivo } from '@/widgets/painel-ao-vivo';
import { AppShell, getTabsForPerfil } from '@/widgets/app-shell';
import { EmptyState } from '@/shared/ui/State';
import { SectionHeader } from '@/shared/ui/SectionHeader';

// Áreas que ainda não têm tela (sem desenho no Figma). Ficam visíveis só para quem tem a
// permissão, porque as abas do AppShell já vêm filtradas por perfil.
function EmConstrucao({ id, titulo, descricao }) {
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={titulo} />
      <EmptyState title="Em construção">{descricao}</EmptyState>
    </section>
  );
}

// Conteúdo de cada aba do Técnico. A Coordenação usa o mesmo painel e ganha as abas extras.
const PAINEIS = {
  'ao-vivo': () => <PainelAoVivo />,
  laboratorios: () => <GradeLaboratorios />,
  aprovacoes: () => (
    <EmConstrucao
      id="titulo-aprovacoes"
      titulo="Aprovações"
      descricao="Aqui o Técnico vai aprovar ou rejeitar os pedidos de agendamento."
    />
  ),
  relatorios: () => (
    <EmConstrucao
      id="titulo-relatorios"
      titulo="Relatórios"
      descricao="Aqui a Coordenação vai acompanhar os relatórios de ocupação dos laboratórios."
    />
  ),
  usuarios: () => (
    <EmConstrucao
      id="titulo-usuarios"
      titulo="Usuários"
      descricao="Aqui a Coordenação vai cadastrar e gerenciar os usuários do sistema."
    />
  ),
};

export function PainelTecnicoPage() {
  // Quem volta do dashboard de um laboratório chega com a aba pedida em location.state
  // (só vale se o perfil tiver essa aba, para ninguém abrir uma área que não é dele)
  const { state } = useLocation();
  const { user } = useSession();
  const abaPedida = state?.tab;
  const abaPermitida = getTabsForPerfil(user.perfil).some((tab) => tab.id === abaPedida);
  const [aba, setAba] = useState(abaPermitida ? abaPedida : undefined);

  return (
    <AppShell titulo="Painel do Técnico" activeTab={aba} onTabChange={setAba}>
      {({ activeTab }) => {
        const Painel = PAINEIS[activeTab];

        return (
          <div role="tabpanel" id={`tabpanel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
            {Painel && <Painel />}
          </div>
        );
      }}
    </AppShell>
  );
}
