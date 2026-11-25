import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SessionProvider } from '@/entities/user';
import { getToken, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { AppShell } from './AppShell.jsx';

jest.mock('@/entities/troca', () => ({
  ...jest.requireActual('@/entities/troca/model/labels.js'),
  getTrocas: jest.fn().mockResolvedValue([]),
  responderTroca: jest.fn(),
}));

const USERS = {
  DOCENTE: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
};

function LocalAtual() {
  return <p data-testid="local">{useLocation().pathname}</p>;
}

function renderShellWithPerfil(perfil, props = {}) {
  const user = USERS[perfil];
  saveSession({ token: makeToken({ id: user.id, perfil }), user });
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={['/painel/docente']}>
        <AppShell titulo="Painel Teste" {...props}>
          {({ activeTab }) => <div data-testid="active-tab">{activeTab}</div>}
        </AppShell>
        <LocalAtual />
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('AppShell (Bloco B)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mostra a logo da instituição no cabeçalho e no rodapé', () => {
    renderShellWithPerfil('DOCENTE');

    const cabecalho = screen.getByRole('banner');
    expect(within(cabecalho).getByRole('img', { name: 'UNINASSAU' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('contentinfo')).getByRole('img', { name: 'UNINASSAU' }),
    ).toBeInTheDocument();
  });

  it('exibe apenas as abas do Docente (Meus Laboratórios, Histórico e Calendário)', () => {
    renderShellWithPerfil('DOCENTE');

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Meus Laboratórios',
      'Histórico',
      'Calendário',
    ]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('exibe as abas do Técnico sem Relatórios ou Usuários', () => {
    renderShellWithPerfil('TECNICO');

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Painel ao vivo',
      'Laboratórios',
      'Aprovações',
      'Calendário',
    ]);
  });

  it('exibe todas as abas do Técnico mais Relatórios, Turmas e Usuários para a Coordenação', () => {
    renderShellWithPerfil('COORDENACAO');

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Painel ao vivo',
      'Laboratórios',
      'Aprovações',
      'Calendário',
      'Relatórios',
      'Turmas',
      'Usuários',
    ]);
  });

  it('permite alternar entre as abas do header por clique e pelas setas do teclado', () => {
    renderShellWithPerfil('DOCENTE');

    expect(screen.getByRole('link', { name: 'Pular para o conteúdo principal' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByTestId('active-tab')).toHaveTextContent('meus-labs');
    const tabMeusLabs = screen.getByRole('tab', { name: 'Meus Laboratórios' });
    const tabHistorico = screen.getByRole('tab', { name: 'Histórico' });

    fireEvent.click(tabHistorico);
    expect(screen.getByTestId('active-tab')).toHaveTextContent('historico');
    expect(tabHistorico).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tabHistorico, { key: 'ArrowLeft' });
    expect(screen.getByTestId('active-tab')).toHaveTextContent('meus-labs');
    expect(tabMeusLabs).toHaveFocus();
  });

  it('abre dropdowns de informações, mensagens, notificações e perfil e fecha com Escape', () => {
    renderShellWithPerfil('DOCENTE');

    fireEvent.click(screen.getByRole('button', { name: 'Informações' }));
    expect(screen.getByRole('dialog', { name: /Informações do SERLabs/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mensagens' }));
    expect(screen.getByRole('dialog', { name: /Mensagens internas/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Notificações' }));
    expect(screen.getByRole('dialog', { name: /Notificações/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('abre o menu do perfil e permite sair da conta', () => {
    renderShellWithPerfil('DOCENTE');

    fireEvent.click(screen.getByRole('button', { name: 'Menu do perfil' }));
    expect(screen.getByRole('menu', { name: /Opções do perfil/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Sair da conta' }));
    expect(getToken()).toBeNull();
  });

  it.each(['DOCENTE', 'TECNICO', 'COORDENACAO'])(
    'o item Configurações do menu do perfil leva a /minha-conta (%s) e fecha o menu',
    (perfil) => {
      renderShellWithPerfil(perfil);
      expect(screen.getByTestId('local')).toHaveTextContent('/painel/docente');

      fireEvent.click(screen.getByRole('button', { name: 'Menu do perfil' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Configurações' }));

      expect(screen.getByTestId('local')).toHaveTextContent('/minha-conta');
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    },
  );

  it('exibe seletor de unidade ativa quando o usuário tem acesso a múltiplas unidades e permite alternar', () => {
    const userMulti = {
      id: 2,
      nome: 'Prof. Diego',
      perfil: 'DOCENTE',
      unidade_id: 1,
      unidade: { id: 1, codigo: 'AJU', nome: 'Unidade Aracaju' },
      unidades: [
        { id: 1, codigo: 'AJU', nome: 'Unidade Aracaju', perfil: 'DOCENTE' },
        { id: 2, codigo: 'MAO', nome: 'Unidade Manaus', perfil: 'DOCENTE' },
      ],
    };
    saveSession({ token: makeToken({ id: 2, perfil: 'DOCENTE', unidade_id: 1 }), user: userMulti });

    render(
      <SessionProvider>
        <MemoryRouter initialEntries={['/painel/docente']}>
          <AppShell titulo="Painel Multi-Unidade">
            {({ activeTab }) => <div data-testid="active-tab">{activeTab}</div>}
          </AppShell>
        </MemoryRouter>
      </SessionProvider>,
    );

    const select = screen.getByRole('combobox', { name: 'Unidade ativa' });
    expect(select).toHaveValue('1');

    fireEvent.change(select, { target: { value: '2' } });
    expect(select).toHaveValue('2');
  });
});
