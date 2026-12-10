import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PERMISSOES, hasPermission, usePermission, useSession } from '@/entities/user';
import { AgendarLabModal } from '@/features/agendar-lab';
import { Button } from '@/shared/ui/Button';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { AppShell, getTabsForPerfil } from '@/widgets/app-shell';
import { CalendarioReservas } from '@/widgets/calendario-reservas';
import { FilaAprovacoes } from '@/widgets/fila-aprovacoes';
import { GestaoTurmas } from '@/widgets/gestao-turmas';
import { GestaoUnidades } from '@/widgets/gestao-unidades';
import { GestaoUsuarios } from '@/widgets/gestao-usuarios';
import { GradeLaboratorios } from '@/widgets/grade-laboratorios';
import { PainelAoVivo } from '@/widgets/painel-ao-vivo';
import { RelatoriosOcupacao } from '@/widgets/relatorios-ocupacao';
import { TrilhaAuditoria } from '@/widgets/trilha-auditoria';
import './PainelTecnicoPage.css';

const SUBABAS = {
  agendamentos: {
    ariaLabel: 'Seções de Agendamentos',
    itens: [
      {
        value: 'aprovacoes',
        label: 'Aprovações',
        permissao: PERMISSOES.APROVAR_AGENDAMENTOS,
        Componente: FilaAprovacoes,
      },
      {
        value: 'calendario',
        label: 'Calendário',
        permissao: PERMISSOES.VER_CALENDARIO,
        Componente: CalendarioReservas,
      },
    ],
  },
  gestao: {
    ariaLabel: 'Seções de Gestão',
    itens: [
      {
        value: 'laboratorios',
        label: 'Laboratórios',
        permissao: PERMISSOES.GERENCIAR_LABORATORIOS,
        Componente: GradeLaboratorios,
      },
      {
        value: 'turmas',
        label: 'Turmas',
        permissao: PERMISSOES.GERENCIAR_TURMAS,
        Componente: GestaoTurmas,
      },
      {
        value: 'usuarios',
        label: 'Usuários',
        permissao: PERMISSOES.GERENCIAR_USUARIOS,
        Componente: GestaoUsuarios,
      },
      {
        value: 'unidades',
        label: 'Unidades',
        permissao: PERMISSOES.GERENCIAR_USUARIOS,
        Componente: GestaoUnidades,
      },
      {
        value: 'auditoria',
        label: 'Histórico de atividades',
        permissao: PERMISSOES.VER_AUDITORIA,
        Componente: TrilhaAuditoria,
      },
    ],
  },
};

const TAB_POR_SUBABA = {
  aprovacoes: 'agendamentos',
  calendario: 'agendamentos',
  laboratorios: 'gestao',
  turmas: 'gestao',
  usuarios: 'gestao',
  unidades: 'gestao',
  auditoria: 'gestao',
};

function getSubabasPermitidas(tabId, perfil) {
  const grupo = SUBABAS[tabId];
  if (!grupo) return [];
  return grupo.itens.filter((item) => hasPermission(perfil, item.permissao));
}

function resolverNavegacaoInicial(state, perfil) {
  const abasPermitidas = getTabsForPerfil(perfil);
  const abaPedida = state?.tab;
  const subAbaPedida = state?.subTab;

  const estadoInicial = {
    aba: undefined,
    subAbas: { agendamentos: 'aprovacoes', gestao: 'laboratorios' },
  };

  if (!abaPedida) return estadoInicial;

  if (abasPermitidas.some((tab) => tab.id === abaPedida)) {
    estadoInicial.aba = abaPedida;
    if (
      subAbaPedida &&
      getSubabasPermitidas(abaPedida, perfil).some((s) => s.value === subAbaPedida)
    ) {
      estadoInicial.subAbas[abaPedida] = subAbaPedida;
    }
    return estadoInicial;
  }

  // Compatibilidade com navegações antigas que apontavam direto para uma sub-aba
  const tabPai = TAB_POR_SUBABA[abaPedida];
  if (
    tabPai &&
    abasPermitidas.some((tab) => tab.id === tabPai) &&
    getSubabasPermitidas(tabPai, perfil).some((s) => s.value === abaPedida)
  ) {
    estadoInicial.aba = tabPai;
    estadoInicial.subAbas[tabPai] = abaPedida;
  }

  return estadoInicial;
}

export function PainelTecnicoPage() {
  const { state } = useLocation();
  const { user } = useSession();
  const perfil = user?.perfil;
  const podeAgendar = usePermission(PERMISSOES.SOLICITAR_AGENDAMENTO);

  const [inicial] = useState(() => resolverNavegacaoInicial(state, perfil));
  const [aba, setAba] = useState(inicial.aba);
  const [subAbas, setSubAbas] = useState(inicial.subAbas);
  const [agendarAberto, setAgendarAberto] = useState(false);
  const [agendamentoTick, setAgendamentoTick] = useState(0);

  const alterarSubAba = (tabId, novaSubAba) => {
    setSubAbas((prev) => ({ ...prev, [tabId]: novaSubAba }));
  };

  const renderConteudo = (activeTab) => {
    if (activeTab === 'ao-vivo') return <PainelAoVivo />;
    if (activeTab === 'relatorios') return <RelatoriosOcupacao />;

    const grupo = SUBABAS[activeTab];
    if (!grupo) return null;

    const permitidas = getSubabasPermitidas(activeTab, perfil);
    if (permitidas.length === 0) return null;

    const subAbaAtual = permitidas.some((item) => item.value === subAbas[activeTab])
      ? subAbas[activeTab]
      : permitidas[0].value;
    const Selecionada = permitidas.find((item) => item.value === subAbaAtual)?.Componente;
    const mostrarBotaoAgendar = activeTab === 'agendamentos' && podeAgendar;

    return (
      <>
        {(permitidas.length > 1 || mostrarBotaoAgendar) && (
          <div className="painel-tecnico__subnav">
            {permitidas.length > 1 && (
              <SegmentedControl
                ariaLabel={grupo.ariaLabel}
                options={permitidas.map(({ value, label }) => ({ value, label }))}
                value={subAbaAtual}
                onChange={(valor) => alterarSubAba(activeTab, valor)}
              />
            )}
            {mostrarBotaoAgendar && (
              <Button variant="primary" size="sm" onClick={() => setAgendarAberto(true)}>
                + Agendar Lab
              </Button>
            )}
          </div>
        )}
        {Selecionada && (
          <Selecionada
            key={activeTab === 'agendamentos' ? `${subAbaAtual}-${agendamentoTick}` : subAbaAtual}
          />
        )}
      </>
    );
  };

  return (
    <AppShell titulo="Painel do Técnico" activeTab={aba} onTabChange={setAba}>
      {({ activeTab }) => (
        <div role="tabpanel" id={`tabpanel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
          {renderConteudo(activeTab)}
          {podeAgendar && (
            <AgendarLabModal
              open={agendarAberto}
              onClose={() => setAgendarAberto(false)}
              onCriada={() => setAgendamentoTick((prev) => prev + 1)}
            />
          )}
        </div>
      )}
    </AppShell>
  );
}
