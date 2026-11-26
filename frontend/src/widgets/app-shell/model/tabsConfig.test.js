import { PERFIS, PERMISSOES } from '@/entities/user';
import { DASHBOARD_TABS, getTabsForPerfil } from './tabsConfig.js';

describe('tabsConfig', () => {
  it('condensa a navegação do Técnico em Painel ao vivo, Agendamentos e Gestão', () => {
    const tabs = getTabsForPerfil(PERFIS.TECNICO);
    expect(tabs.map((t) => t.id)).toEqual(['ao-vivo', 'agendamentos', 'gestao']);
  });

  it('retorna apenas as abas do Docente', () => {
    const tabs = getTabsForPerfil(PERFIS.DOCENTE);
    expect(tabs.map((t) => t.id)).toEqual(['meus-labs', 'historico', 'calendario']);
  });

  it('retorna as 4 abas condensadas para a Coordenação (incluindo Relatórios)', () => {
    const tabs = getTabsForPerfil(PERFIS.COORDENACAO);
    expect(tabs.map((t) => t.id)).toEqual(['ao-vivo', 'agendamentos', 'gestao', 'relatorios']);

    const abaRelatorios = DASHBOARD_TABS.find((t) => t.id === 'relatorios');
    expect(abaRelatorios).toEqual({
      id: 'relatorios',
      label: 'Relatórios',
      permissao: PERMISSOES.VER_RELATORIOS,
    });
  });

  it('retorna Painel ao vivo, Gestão e Relatórios para o ADMIN (sem Agendamentos)', () => {
    const tabs = getTabsForPerfil(PERFIS.ADMIN);
    expect(tabs.map((t) => t.id)).toEqual(['ao-vivo', 'gestao', 'relatorios']);
  });

  it('retorna lista vazia para perfil nulo ou indefinido', () => {
    expect(getTabsForPerfil(null)).toEqual([]);
    expect(getTabsForPerfil(undefined)).toEqual([]);
  });
});
