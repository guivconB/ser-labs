import { PERFIS, PERMISSOES, hasPermission } from '@/entities/user';

// Configuração única das abas do header por permissão.
// Docente: Meus Laboratórios / Histórico / Calendário
// Técnico: Painel ao vivo / Agendamentos / Gestão
// Coordenação: Painel ao vivo / Agendamentos / Gestão / Relatórios
export const DASHBOARD_TABS = Object.freeze([
  {
    id: 'meus-labs',
    label: 'Meus Laboratórios',
    permissao: PERMISSOES.SOLICITAR_AGENDAMENTO,
    perfis: [PERFIS.DOCENTE],
  },
  {
    id: 'historico',
    label: 'Histórico',
    permissao: PERMISSOES.VER_PROPRIO_HISTORICO,
  },
  {
    id: 'calendario',
    label: 'Calendário',
    permissao: PERMISSOES.VER_CALENDARIO,
    perfis: [PERFIS.DOCENTE],
  },
  {
    id: 'ao-vivo',
    label: 'Painel ao vivo',
    permissao: PERMISSOES.VER_PAINEL_AO_VIVO,
  },
  {
    id: 'agendamentos',
    label: 'Agendamentos',
    permissao: PERMISSOES.APROVAR_AGENDAMENTOS,
  },
  {
    id: 'gestao',
    label: 'Gestão',
    permissao: PERMISSOES.GERENCIAR_LABORATORIOS,
  },
  {
    id: 'relatorios',
    label: 'Relatórios',
    permissao: PERMISSOES.VER_RELATORIOS,
  },
]);

export function getTabsForPerfil(perfil) {
  if (!perfil) return [];
  return DASHBOARD_TABS.filter(
    (tab) => hasPermission(perfil, tab.permissao) && (!tab.perfis || tab.perfis.includes(perfil)),
  );
}
