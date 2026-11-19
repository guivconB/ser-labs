import { PERFIS, PERMISSOES } from '@/entities/user';
import { DASHBOARD_TABS, getTabsForPerfil } from './tabsConfig.js';

describe('tabsConfig', () => {
  it('contém a aba "turmas" configurada com GERENCIAR_TURMAS entre relatorios e usuarios', () => {
    const ids = DASHBOARD_TABS.map((t) => t.id);
    const indexRelatorios = ids.indexOf('relatorios');
    const indexTurmas = ids.indexOf('turmas');
    const indexUsuarios = ids.indexOf('usuarios');

    expect(indexTurmas).toBe(indexRelatorios + 1);
    expect(indexUsuarios).toBe(indexTurmas + 1);

    const abaTurmas = DASHBOARD_TABS[indexTurmas];
    expect(abaTurmas).toEqual({
      id: 'turmas',
      label: 'Turmas',
      permissao: PERMISSOES.GERENCIAR_TURMAS,
    });
  });

  it('retorna apenas as abas do Docente', () => {
    const tabs = getTabsForPerfil(PERFIS.DOCENTE);
    expect(tabs.map((t) => t.id)).toEqual(['meus-labs', 'historico', 'calendario']);
  });

  it('retorna apenas as abas do Técnico, sem relatórios, turmas ou usuários', () => {
    const tabs = getTabsForPerfil(PERFIS.TECNICO);
    expect(tabs.map((t) => t.id)).toEqual(['ao-vivo', 'laboratorios', 'aprovacoes', 'calendario']);
  });

  it('retorna todas as abas para a Coordenação, incluindo Turmas entre Relatórios e Usuários', () => {
    const tabs = getTabsForPerfil(PERFIS.COORDENACAO);
    expect(tabs.map((t) => t.id)).toEqual([
      'ao-vivo',
      'laboratorios',
      'aprovacoes',
      'calendario',
      'relatorios',
      'turmas',
      'usuarios',
    ]);
  });

  it('retorna lista vazia para perfil nulo ou indefinido', () => {
    expect(getTabsForPerfil(null)).toEqual([]);
    expect(getTabsForPerfil(undefined)).toEqual([]);
  });
});
