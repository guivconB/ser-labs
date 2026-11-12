import { PERMISSOES, hasPermission } from '@/entities/user';

// Configuração única das abas do header por permissão (Bloco B2).
// Docente: Meus Labs / Histórico
// Técnico: Painel ao vivo / Laboratórios / Aprovações
// Coordenação: herda Técnico + Relatórios / Usuários
export const DASHBOARD_TABS = Object.freeze([
  {
    id: 'meus-labs',
    label: 'Meus Laboratórios',
    permissao: PERMISSOES.SOLICITAR_AGENDAMENTO,
  },
  {
    id: 'historico',
    label: 'Histórico',
    permissao: PERMISSOES.VER_PROPRIO_HISTORICO,
  },
  {
    id: 'ao-vivo',
    label: 'Painel ao vivo',
    permissao: PERMISSOES.VER_PAINEL_AO_VIVO,
  },
  {
    id: 'laboratorios',
    label: 'Laboratórios',
    permissao: PERMISSOES.GERENCIAR_LABORATORIOS,
  },
  {
    id: 'aprovacoes',
    label: 'Aprovações',
    permissao: PERMISSOES.APROVAR_AGENDAMENTOS,
  },
  {
    id: 'relatorios',
    label: 'Relatórios',
    permissao: PERMISSOES.VER_RELATORIOS,
  },
  {
    id: 'turmas',
    label: 'Turmas',
    permissao: PERMISSOES.GERENCIAR_TURMAS,
  },
  {
    id: 'usuarios',
    label: 'Usuários',
    permissao: PERMISSOES.GERENCIAR_USUARIOS,
  },
]);

export function getTabsForPerfil(perfil) {
  if (!perfil) return [];
  return DASHBOARD_TABS.filter((tab) => hasPermission(perfil, tab.permissao));
}
