import { PERFIS } from '@/entities/user';

const STEP_DEFAULTS = {
  disableBeacon: true,
  spotlightClicks: false,
};

export function getTourSteps(perfil) {
  switch (perfil) {
    case PERFIS.DOCENTE:
      return [
        {
          ...STEP_DEFAULTS,
          target: '#tab-meus-labs',
          title: 'Meus Laboratórios',
          content:
            'Aqui você acompanha suas próximas aulas, inicia e finaliza o uso do laboratório e acessa novos agendamentos.',
        },
        {
          ...STEP_DEFAULTS,
          target: '[data-tour="btn-agendar"]',
          title: 'Agendar laboratório',
          content:
            'Clique aqui para abrir o assistente de agendamento em etapas: área, laboratório, turma, data e horários.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-calendario',
          title: 'Calendário e troca de horários',
          content:
            'Consulte a agenda dos laboratórios e solicite troca de horário diretamente nos blocos ocupados.',
        },
        {
          ...STEP_DEFAULTS,
          target: '[data-tour="notificacoes-sino"]',
          title: 'Notificações e pedidos de troca',
          content:
            'Acompanhe aprovações, avisos e responda aos pedidos de troca enviados por outros docentes.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-historico',
          title: 'Histórico de reservas',
          content: 'Veja reservas anteriores e envie feedbacks após finalizar suas aulas.',
        },
      ];

    case PERFIS.TECNICO:
      return [
        {
          ...STEP_DEFAULTS,
          target: '#tab-ao-vivo',
          title: 'Painel ao vivo',
          content: 'Acompanhe em tempo real quais laboratórios estão livres ou em aula.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-agendamentos',
          title: 'Aprovações e calendário',
          content:
            'Analise solicitações pendentes, confira documentos e aprove ou rejeite reservas da sua área.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-gestao',
          title: 'Gestão de laboratórios',
          content: 'Cadastre ou atualize laboratórios e controle o inventário de equipamentos.',
        },
        {
          ...STEP_DEFAULTS,
          target: '[data-tour="notificacoes-sino"]',
          title: 'Notificações',
          content: 'Receba alertas de novas solicitações e atualizações importantes.',
        },
      ];

    case PERFIS.COORDENACAO:
      return [
        {
          ...STEP_DEFAULTS,
          target: '#tab-ao-vivo',
          title: 'Painel ao vivo',
          content: 'Monitore em tempo real a ocupação dos laboratórios da sua unidade.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-agendamentos',
          title: 'Aprovações e calendário',
          content: 'Gerencie a fila de aprovações e acompanhe o calendário de reservas.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-gestao',
          title: 'Gestão da unidade',
          content:
            'Cadastre e importe usuários, gerencie turmas, laboratórios, vínculos e acompanhe o Histórico de atividades da sua unidade.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-relatorios',
          title: 'Relatórios gerenciais',
          content: 'Consulte indicadores de ocupação e exporte relatórios em CSV e PDF.',
        },
      ];

    case PERFIS.ADMIN:
      return [
        {
          ...STEP_DEFAULTS,
          target: '#tab-gestao',
          title: 'Gestão de Unidades e Instituições',
          content:
            'Acesse as subabas Unidades e Histórico de atividades para gerenciar instituições, campi, fusos horários, vínculos e auditar ações em todas as unidades.',
        },
        {
          ...STEP_DEFAULTS,
          target: '[data-tour="header-unidade"]',
          title: 'Navegação multi-unidade',
          content:
            'Alterne entre qualquer unidade ativa do sistema sem precisar de vínculo específico.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-ao-vivo',
          title: 'Painel ao vivo',
          content: 'Acompanhe a operação em tempo real na unidade selecionada.',
        },
        {
          ...STEP_DEFAULTS,
          target: '#tab-relatorios',
          title: 'Relatórios',
          content: 'Analise métricas de uso e exporte relatórios da unidade ativa.',
        },
      ];

    default:
      return [];
  }
}
