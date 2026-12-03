import { ROUTES } from '@/shared/config/routes.js';
import { PERFIS } from './perfis.js';

// Tudo que uma tela pode mostrar ou esconder conforme o perfil.
// Esta checagem é só visual: quem garante o acesso é o backend (roleMiddleware).
export const PERMISSOES = Object.freeze({
  // Todos os perfis
  VER_CONFIGURACOES: 'ver_configuracoes',
  VER_MENSAGENS: 'ver_mensagens',
  VER_NOTIFICACOES: 'ver_notificacoes',
  VER_CALENDARIO: 'ver_calendario',

  // Docente
  SOLICITAR_AGENDAMENTO: 'solicitar_agendamento',
  VER_PROPRIO_HISTORICO: 'ver_proprio_historico',

  // Técnico (e Coordenação, que herda)
  VER_PAINEL_AO_VIVO: 'ver_painel_ao_vivo', // a "câmera dos técnicos": todos os labs em tempo real
  APROVAR_AGENDAMENTOS: 'aprovar_agendamentos',
  GERENCIAR_LABORATORIOS: 'gerenciar_laboratorios',

  // Só Coordenação e Admin
  VER_RELATORIOS: 'ver_relatorios',
  VER_AUDITORIA: 'ver_auditoria',
  GERENCIAR_TURMAS: 'gerenciar_turmas',
  GERENCIAR_USUARIOS: 'gerenciar_usuarios',
  EXCLUIR_LABORATORIO: 'excluir_laboratorio', // desativar e reativar laboratórios

  // Só Admin
  GERENCIAR_UNIDADES: 'gerenciar_unidades',
});

// Textos para exibir as permissões na tela
export const PERMISSAO_LABEL = Object.freeze({
  [PERMISSOES.VER_CONFIGURACOES]: 'Configurações',
  [PERMISSOES.VER_MENSAGENS]: 'Mensagens internas',
  [PERMISSOES.VER_NOTIFICACOES]: 'Notificações',
  [PERMISSOES.VER_CALENDARIO]: 'Calendário de reservas',
  [PERMISSOES.SOLICITAR_AGENDAMENTO]: 'Solicitar agendamento de laboratório',
  [PERMISSOES.VER_PROPRIO_HISTORICO]: 'Histórico dos meus agendamentos',
  [PERMISSOES.VER_PAINEL_AO_VIVO]: 'Painel ao vivo dos laboratórios',
  [PERMISSOES.APROVAR_AGENDAMENTOS]: 'Aprovar ou rejeitar agendamentos',
  [PERMISSOES.GERENCIAR_LABORATORIOS]: 'Gerenciar laboratórios',
  [PERMISSOES.VER_RELATORIOS]: 'Relatórios gerenciais',
  [PERMISSOES.VER_AUDITORIA]: 'Trilha de auditoria',
  [PERMISSOES.GERENCIAR_TURMAS]: 'Gerenciar turmas',
  [PERMISSOES.GERENCIAR_USUARIOS]: 'Gerenciar usuários',
  [PERMISSOES.EXCLUIR_LABORATORIO]: 'Desativar e reativar laboratórios',
  [PERMISSOES.GERENCIAR_UNIDADES]: 'Gerenciar unidades e instituições',
});

const P = PERMISSOES;

const COMUNS = [P.VER_CONFIGURACOES, P.VER_MENSAGENS, P.VER_NOTIFICACOES, P.VER_CALENDARIO];
const DO_DOCENTE = [...COMUNS, P.SOLICITAR_AGENDAMENTO, P.VER_PROPRIO_HISTORICO];
const DO_TECNICO = [
  ...COMUNS,
  P.SOLICITAR_AGENDAMENTO,
  P.VER_PAINEL_AO_VIVO,
  P.APROVAR_AGENDAMENTOS,
  P.GERENCIAR_LABORATORIOS,
];
// A Coordenação tem todos os privilégios do Técnico e mais os dela
const DA_COORDENACAO = [
  ...DO_TECNICO,
  P.VER_RELATORIOS,
  P.VER_AUDITORIA,
  P.GERENCIAR_TURMAS,
  P.GERENCIAR_USUARIOS,
  P.EXCLUIR_LABORATORIO,
];

const PERMISSOES_POR_PERFIL = Object.freeze({
  [PERFIS.DOCENTE]: new Set(DO_DOCENTE),
  [PERFIS.TECNICO]: new Set(DO_TECNICO),
  [PERFIS.COORDENACAO]: new Set(DA_COORDENACAO),
  [PERFIS.ADMIN]: new Set([
    ...COMUNS,
    P.VER_PAINEL_AO_VIVO,
    P.GERENCIAR_LABORATORIOS,
    P.VER_RELATORIOS,
    P.VER_AUDITORIA,
    P.GERENCIAR_TURMAS,
    P.GERENCIAR_USUARIOS,
    P.EXCLUIR_LABORATORIO,
    P.GERENCIAR_UNIDADES,
  ]),
});

export function hasPermission(perfil, permissao) {
  return PERMISSOES_POR_PERFIL[perfil]?.has(permissao) ?? false;
}

export function getPermissions(perfil) {
  return [...(PERMISSOES_POR_PERFIL[perfil] ?? [])];
}

// Para onde cada perfil vai depois de entrar
export function getHomePath(perfil) {
  return perfil === PERFIS.DOCENTE ? ROUTES.PAINEL_DOCENTE : ROUTES.PAINEL_TECNICO;
}
