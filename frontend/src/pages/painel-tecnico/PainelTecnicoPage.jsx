import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSession } from '@/entities/user';
import { GradeLaboratorios } from '@/widgets/grade-laboratorios';
import { PainelAoVivo } from '@/widgets/painel-ao-vivo';
import { GestaoUsuarios } from '@/widgets/gestao-usuarios';
import { GestaoTurmas } from '@/widgets/gestao-turmas';
import { CalendarioReservas } from '@/widgets/calendario-reservas';
import { FilaAprovacoes } from '@/widgets/fila-aprovacoes';
import { RelatoriosOcupacao } from '@/widgets/relatorios-ocupacao';
import { AppShell, getTabsForPerfil } from '@/widgets/app-shell';

// Conteúdo de cada aba do Técnico. A Coordenação usa o mesmo painel e ganha as abas extras.
const PAINEIS = {
  'ao-vivo': () => <PainelAoVivo />,
  laboratorios: () => <GradeLaboratorios />,
  aprovacoes: () => <FilaAprovacoes />,
  calendario: () => <CalendarioReservas />,
  relatorios: () => <RelatoriosOcupacao />,
  turmas: () => <GestaoTurmas />,
  usuarios: () => <GestaoUsuarios />,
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
