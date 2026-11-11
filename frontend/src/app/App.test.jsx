import { act, fireEvent, render, screen } from '@testing-library/react';
import { SESSION_EXPIRED_EVENT } from '@/shared/api';
import { getToken, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { loginUser } from '@/features/login/api/loginUser.js';
import App from './App.jsx';

jest.mock('@/features/login/api/loginUser.js');

const USERS = {
  DOCENTE: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
};

function loginAs(perfil) {
  const user = USERS[perfil];
  saveSession({ token: makeToken({ id: user.id, perfil }), user });
}

function renderAt(path) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('App (rotas)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.resetAllMocks();
  });

  it('renderiza a Intro em "/"', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
  });

  it('em "/registrar" avisa que o acesso é liberado pela Coordenação', () => {
    renderAt('/registrar');
    expect(screen.getByRole('heading', { name: 'Primeiro acesso' })).toBeInTheDocument();
    expect(screen.getByText(/exclusivamente pela/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('mostra o aviso de sessão expirada em "/login?expirado=true"', () => {
    renderAt('/login?expirado=true');
    expect(screen.getByText(/sessão expirou ou a conta foi inativada/)).toBeInTheDocument();
  });

  it('um 401 numa rota protegida encerra a sessão e volta ao login com aviso', () => {
    loginAs('COORDENACAO');
    renderAt('/painel/tecnico');
    expect(getToken()).not.toBeNull();

    act(() => {
      window.localStorage.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(window.location.pathname + window.location.search).toBe('/login?expirado=true');
    expect(screen.getByText(/Faça login novamente/)).toBeInTheDocument();
  });

  it('renderiza a página de login em "/login"', () => {
    renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('renderiza a página de senha esquecida em "/esqueci-senha"', () => {
    renderAt('/esqueci-senha');
    expect(screen.getByRole('heading', { name: 'Esqueci a senha' })).toBeInTheDocument();
  });

  it('renderiza a página 404 em rotas inexistentes', () => {
    renderAt('/rota-que-nao-existe');
    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument();
  });

  describe('painel', () => {
    it('sem login, manda para o login', () => {
      renderAt('/painel/docente');
      expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/login');
    });

    it('"/painel" leva o docente para o painel do docente', () => {
      loginAs('DOCENTE');
      renderAt('/painel');
      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/painel/docente');
    });

    it('"/painel" leva técnico e coordenação para o painel do técnico', () => {
      loginAs('TECNICO');
      renderAt('/painel');
      expect(screen.getByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
    });

    it('o docente não abre o painel do técnico', () => {
      loginAs('DOCENTE');
      renderAt('/painel/tecnico');
      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('técnico e coordenação não abrem o painel do docente', () => {
      loginAs('COORDENACAO');
      renderAt('/painel/docente');
      expect(screen.getByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
    });

    it('só a coordenação vê as abas extras (Relatórios e Usuários)', () => {
      loginAs('TECNICO');
      const { unmount } = renderAt('/painel/tecnico');
      expect(screen.queryByRole('tab', { name: 'Relatórios' })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Usuários' })).not.toBeInTheDocument();
      unmount();

      loginAs('COORDENACAO');
      renderAt('/painel/tecnico');
      expect(screen.getByRole('tab', { name: 'Relatórios' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Usuários' })).toBeInTheDocument();
    });

    it('o técnico abre o dashboard de um laboratório', async () => {
      loginAs('TECNICO');
      renderAt('/painel/tecnico/laboratorios/1');

      expect(
        await screen.findByRole('heading', { name: 'Informática LAB 01' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '← Voltar para Laboratórios' })).toBeInTheDocument();
    });

    it('o docente não abre o dashboard de um laboratório', () => {
      loginAs('DOCENTE');
      renderAt('/painel/tecnico/laboratorios/1');

      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('quem já está logado e abre "/" vai para o painel', () => {
      loginAs('DOCENTE');
      renderAt('/');
      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('quem já está logado e abre o login vai para o painel', () => {
      loginAs('DOCENTE');
      renderAt('/login');
      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('Sair encerra a sessão e volta para o login', () => {
      loginAs('DOCENTE');
      renderAt('/painel/docente');
      fireEvent.click(screen.getByRole('button', { name: 'Menu do perfil' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Sair da conta' }));
      expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
      expect(getToken()).toBeNull();
    });

    it('depois do login, vai para o painel do perfil', async () => {
      loginUser.mockResolvedValue({
        token: makeToken({ id: 3, perfil: 'TECNICO' }),
        user: USERS.TECNICO,
      });
      renderAt('/login');

      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'tecnico@serlabs.edu.br' },
      });
      fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'tecnico123' } });
      fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/painel/tecnico');
    });
  });
});
