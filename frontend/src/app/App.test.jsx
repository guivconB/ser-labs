import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SESSION_EXPIRED_EVENT } from '@/shared/api';
import { getDashboardLaboratorio, getStatusAoVivo } from '@/entities/laboratorio';
import { changeOwnPassword, getMeuPerfil, registrarConsentimentoLgpd } from '@/entities/user';
import { getToken, getUser, saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { loginUser } from '@/features/login/api/loginUser.js';
import App from './App.jsx';

jest.mock('@/features/login/api/loginUser.js');
jest.mock('@/entities/laboratorio', () => ({
  ...jest.requireActual('@/entities/laboratorio'),
  getDashboardLaboratorio: jest.fn(),
  getStatusAoVivo: jest.fn(),
}));
jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  changeOwnPassword: jest.fn(),
  getMeuPerfil: jest.fn(),
  registrarConsentimentoLgpd: jest.fn(),
}));

const USERS = {
  DOCENTE: { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' },
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
};

function loginAs(perfil) {
  const user = USERS[perfil];
  saveSession({ token: makeToken({ id: user.id, perfil }), user });
}

function renderAt(path, props) {
  window.history.pushState({}, '', path);
  return render(<App {...props} />);
}

describe('App (rotas)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.resetAllMocks();
    registrarConsentimentoLgpd.mockResolvedValue({ message: 'ok' });
    getStatusAoVivo.mockResolvedValue([]);
    getDashboardLaboratorio.mockResolvedValue({
      laboratorio: {
        id: 1,
        nome: 'Informática LAB 01',
        localizacao: 'Sala 701',
        area_codigo: 'TI',
      },
      periodo: 'SEMANA',
      total_agendamentos: 5,
      professores_frequentes: [],
      horarios_mais_solicitados: [],
      agendamentos_semana: [],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renderiza a Intro em "/" via rota lazy', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
  });

  it('exibe LoadingScreen somente após o atraso mínimo durante restauração lenta da sessão', async () => {
    jest.useFakeTimers();
    let resolver;
    const restoreSession = jest.fn(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );

    renderAt('/', { restoreSession });

    // Antes dos 300 ms, o Loading não pisca
    expect(screen.queryByRole('status', { name: 'Restaurando sessão…' })).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(screen.getByRole('status', { name: 'Restaurando sessão…' })).toBeInTheDocument();

    await act(async () => {
      resolver(null);
    });

    jest.useRealTimers();
    expect(await screen.findByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
  });

  it('não pisca LoadingScreen quando a restauração da sessão termina antes dos 300 ms', async () => {
    jest.useFakeTimers();
    let resolver;
    const restoreSession = jest.fn(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );

    renderAt('/', { restoreSession });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.queryByRole('status', { name: 'Restaurando sessão…' })).not.toBeInTheDocument();

    await act(async () => {
      resolver(null);
    });

    jest.useRealTimers();
    expect(await screen.findByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
  });

  it('não existe cadastro público: "/registrar" cai na página 404', async () => {
    renderAt('/registrar');
    expect(await screen.findByRole('heading', { name: /404/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/');
  });

  it('mostra o aviso de sessão expirada em "/login?expirado=true"', async () => {
    renderAt('/login?expirado=true');
    expect(await screen.findByText(/sessão expirou ou a conta foi inativada/)).toBeInTheDocument();
  });

  it('um 401 numa rota protegida encerra a sessão e volta ao login com aviso', async () => {
    loginAs('COORDENACAO');
    renderAt('/painel/tecnico');
    expect(
      await screen.findByRole('heading', { name: 'Painel do Técnico' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(getToken()).not.toBeNull();

    act(() => {
      window.localStorage.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(window.location.pathname + window.location.search).toBe('/login?expirado=true');
    expect(screen.getByText(/Faça login novamente/)).toBeInTheDocument();
  });

  it('renderiza a página de login em "/login"', async () => {
    renderAt('/login');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('renderiza a página de senha esquecida em "/esqueci-senha"', async () => {
    renderAt('/esqueci-senha');
    expect(await screen.findByRole('heading', { name: 'Esqueci a senha' })).toBeInTheDocument();
  });

  it('abre a tela de nova senha pelo link do email, em "/redefinir-senha?token=..."', async () => {
    renderAt('/redefinir-senha?token=abc123');
    expect(await screen.findByRole('heading', { name: 'Criar nova senha' })).toBeInTheDocument();
  });

  it('o link de nova senha abre mesmo com alguém logado', async () => {
    loginAs('DOCENTE');
    renderAt('/redefinir-senha?token=abc123');
    expect(await screen.findByRole('heading', { name: 'Criar nova senha' })).toBeInTheDocument();
  });

  it('avisa que o link é inválido quando "/redefinir-senha" vem sem token', async () => {
    renderAt('/redefinir-senha');
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
  });

  it('renderiza a página 404 em rotas inexistentes', async () => {
    loginAs('COORDENACAO');
    renderAt('/rota-que-nao-existe');
    expect(await screen.findByRole('heading', { name: /404/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute(
      'href',
      '/painel',
    );
  });

  describe('primeiro acesso (senha temporária)', () => {
    function loginComSenhaTemporaria() {
      const user = { ...USERS.TECNICO, must_change_password: true };
      saveSession({ token: makeToken({ id: user.id, perfil: user.perfil }), user });
    }

    it('manda quem tem senha temporária para "/trocar-senha", mesmo pedindo o painel', async () => {
      loginComSenhaTemporaria();
      renderAt('/painel/tecnico');

      expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/trocar-senha');
    });

    it('quem já trocou a senha ainda pode abrir a tela de troca voluntariamente', async () => {
      loginAs('TECNICO');
      renderAt('/trocar-senha');
      expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
    });

    it('depois de trocar a senha, vai para o painel do perfil', async () => {
      changeOwnPassword.mockResolvedValue({ message: 'ok' });
      loginComSenhaTemporaria();
      renderAt('/trocar-senha');

      fireEvent.change(await screen.findByLabelText('Senha temporária'), {
        target: { value: 'temp-123' },
      });
      fireEvent.change(screen.getByLabelText('Nova senha'), {
        target: { value: 'senha-nova-123' },
      });
      fireEvent.change(screen.getByLabelText('Confirmar nova senha'), {
        target: { value: 'senha-nova-123' },
      });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

      await waitFor(() => expect(window.location.pathname).toBe('/painel/tecnico'));
      expect(getUser().must_change_password).toBe(false);
    });

    it('Sair encerra a sessão e volta ao login', async () => {
      loginComSenhaTemporaria();
      renderAt('/trocar-senha');

      fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));

      expect(getToken()).toBeNull();
      expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    });

    it('no login com senha temporária, vai para a troca de senha', async () => {
      loginUser.mockResolvedValue({
        token: makeToken({ id: 3, perfil: 'TECNICO' }),
        user: { ...USERS.TECNICO, must_change_password: true },
      });
      renderAt('/login');

      fireEvent.change(await screen.findByLabelText('Email'), {
        target: { value: 'carla@serlabs.edu.br' },
      });
      fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'temp-123' } });
      fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
    });
  });

  describe('painel', () => {
    it('sem login, manda para o login', async () => {
      renderAt('/painel/docente');
      expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/login');
    });

    it('"/painel" leva o docente para o painel do docente', async () => {
      loginAs('DOCENTE');
      renderAt('/painel');
      expect(await screen.findByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/painel/docente');
    });

    it('"/painel" leva técnico e coordenação para o painel do técnico', async () => {
      loginAs('TECNICO');
      renderAt('/painel');
      expect(await screen.findByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
    });

    it('o docente não abre o painel do técnico e vê página 403', async () => {
      loginAs('DOCENTE');
      renderAt('/painel/tecnico');
      expect(await screen.findByRole('heading', { name: /403/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir para o painel' })).toHaveAttribute(
        'href',
        '/painel',
      );
    });

    it('técnico e coordenação não abrem o painel do docente e vêem página 403', async () => {
      loginAs('COORDENACAO');
      renderAt('/painel/docente');
      expect(await screen.findByRole('heading', { name: /403/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir para o painel' })).toHaveAttribute(
        'href',
        '/painel',
      );
    });

    it('só a coordenação vê as abas extras (Relatórios e sub-aba Usuários em Gestão)', async () => {
      loginAs('TECNICO');
      const { unmount } = renderAt('/painel/tecnico');
      await screen.findByRole('heading', { name: 'Painel do Técnico' });
      expect(screen.queryByRole('tab', { name: 'Relatórios' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));
      expect(screen.queryByRole('radio', { name: 'Usuários' })).not.toBeInTheDocument();
      unmount();

      loginAs('COORDENACAO');
      renderAt('/painel/tecnico');
      await screen.findByRole('heading', { name: 'Painel do Técnico' });
      expect(screen.getByRole('tab', { name: 'Relatórios' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));
      expect(screen.getByRole('radio', { name: 'Usuários' })).toBeInTheDocument();
    });

    it('o técnico abre o dashboard de um laboratório', async () => {
      loginAs('TECNICO');
      renderAt('/painel/tecnico/laboratorios/1');

      expect(
        await screen.findByRole('heading', { name: 'Informática LAB 01' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '← Voltar para Laboratórios' })).toBeInTheDocument();
    });

    it('o docente não abre o dashboard de um laboratório e vê página 403', async () => {
      loginAs('DOCENTE');
      renderAt('/painel/tecnico/laboratorios/1');

      expect(await screen.findByRole('heading', { name: /403/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir para o painel' })).toHaveAttribute(
        'href',
        '/painel',
      );
    });

    it('quem já está logado e abre "/" vai para o painel', async () => {
      loginAs('DOCENTE');
      renderAt('/');
      expect(await screen.findByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('quem já está logado e abre o login vai para o painel', async () => {
      loginAs('DOCENTE');
      renderAt('/login');
      expect(await screen.findByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });

    it('Sair encerra a sessão e volta para o login', async () => {
      loginAs('DOCENTE');
      renderAt('/painel/docente');
      await screen.findByRole('heading', { name: 'Painel do Docente' });
      fireEvent.click(screen.getByRole('button', { name: 'Menu do perfil' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Sair da conta' }));
      expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
      expect(getToken()).toBeNull();
    });

    it('depois do login, vai para o painel do perfil', async () => {
      loginUser.mockResolvedValue({
        token: makeToken({ id: 3, perfil: 'TECNICO' }),
        user: USERS.TECNICO,
      });
      renderAt('/login');

      fireEvent.change(await screen.findByLabelText('Email'), {
        target: { value: 'tecnico@serlabs.edu.br' },
      });
      fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'tecnico123' } });
      fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/painel/tecnico');
    });
  });

  describe('minha conta', () => {
    let currentUser;

    beforeEach(() => {
      getMeuPerfil.mockImplementation(() => Promise.resolve({ ...currentUser, ativo: true }));
    });

    it('sem login, manda para o login', async () => {
      renderAt('/minha-conta');
      expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/login');
    });

    it('com senha temporária, manda para a troca de senha do primeiro acesso', async () => {
      const user = { ...USERS.DOCENTE, must_change_password: true };
      saveSession({ token: makeToken({ id: user.id, perfil: user.perfil }), user });
      renderAt('/minha-conta');

      expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/trocar-senha');
    });

    it.each(['DOCENTE', 'TECNICO', 'COORDENACAO'])(
      'o item Configurações do menu abre "Minha conta" para %s',
      async (perfil) => {
        currentUser = { ...USERS[perfil], email: 'conta@serlabs.edu.br' };
        loginAs(perfil);
        renderAt('/painel');

        const profileMenuBtn = await screen.findByRole('button', { name: 'Menu do perfil' });
        fireEvent.click(profileMenuBtn);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Configurações' }));

        expect(
          await screen.findByRole('heading', { level: 1, name: 'Minha conta' }),
        ).toBeInTheDocument();
        expect(window.location.pathname).toBe('/minha-conta');
        expect(await screen.findByText('conta@serlabs.edu.br')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Alterar senha' })).toBeInTheDocument();
      },
    );

    it('uma aba do header leva de volta ao painel do perfil', async () => {
      currentUser = { ...USERS.COORDENACAO, email: 'coord@serlabs.edu.br' };
      loginAs('COORDENACAO');
      renderAt('/minha-conta');
      await screen.findByText('coord@serlabs.edu.br');

      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));

      expect(await screen.findByRole('heading', { name: 'Painel do Técnico' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/painel/tecnico');
      expect(screen.getByRole('tab', { name: 'Gestão' })).toHaveAttribute('aria-selected', 'true');
    });
  });
});
