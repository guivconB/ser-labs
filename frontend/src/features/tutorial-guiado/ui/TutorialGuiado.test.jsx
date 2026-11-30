import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { PERFIS, useSession } from '@/entities/user';
import { env } from '@/shared/config/env.js';
import { saveCookieConsent } from '@/shared/lib';
import { saveTourState, setTourDisabled } from '../model/tourStorage.js';
import { TutorialGuiado } from './TutorialGuiado.jsx';

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  useSession: jest.fn(),
}));

jest.mock('react-joyride', () => ({
  ACTIONS: { CLOSE: 'close', PREV: 'prev', NEXT: 'next' },
  EVENTS: { TARGET_NOT_FOUND: 'error:target_not_found', STEP_AFTER: 'step:after' },
  STATUS: { FINISHED: 'finished', SKIPPED: 'skipped' },
  Joyride: ({ run, steps, stepIndex, onEvent, locale }) => {
    if (!run) return null;
    const step = steps[stepIndex];
    return (
      <div data-testid="joyride-mock" data-step-index={stepIndex}>
        <span>{step?.title}</span>
        <span>{locale?.next}</span>
        <button
          type="button"
          onClick={() =>
            onEvent({
              action: 'next',
              index: stepIndex,
              status: 'running',
              type: 'error:target_not_found',
            })
          }
        >
          Simular alvo ausente
        </button>
        <button
          type="button"
          onClick={() =>
            onEvent({
              action: 'skip',
              index: stepIndex,
              status: 'skipped',
              type: 'tour:end',
            })
          }
        >
          {locale?.skip || 'Pular'}
        </button>
      </div>
    );
  },
}));

describe('TutorialGuiado (#28)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.clearAllMocks();
  });

  it('não inicia enquanto must_change_password for true ou sem consentimento LGPD', () => {
    useSession.mockReturnValue({
      isAuthenticated: true,
      user: { id: 10, perfil: PERFIS.DOCENTE, must_change_password: true },
    });

    const { rerender } = render(
      <MemoryRouter>
        <TutorialGuiado />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();

    // Trocou senha, mas ainda sem consentimento LGPD
    useSession.mockReturnValue({
      isAuthenticated: true,
      user: { id: 10, perfil: PERFIS.DOCENTE, must_change_password: false },
    });
    rerender(
      <MemoryRouter>
        <TutorialGuiado />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();
  });

  it('inicia após troca de senha e consentimento LGPD, avança em alvo ausente e persiste ao pular', () => {
    saveCookieConsent({ preferencias: false });
    useSession.mockReturnValue({
      isAuthenticated: true,
      user: { id: 10, perfil: PERFIS.ADMIN, must_change_password: false },
    });

    render(
      <MemoryRouter>
        <TutorialGuiado />
      </MemoryRouter>,
    );

    const joyride = screen.getByTestId('joyride-mock');
    expect(joyride).toHaveAttribute('data-step-index', '0');
    expect(screen.getByText('Gestão de Unidades e Instituições')).toBeInTheDocument();

    // Elemento ausente não trava o tour: avança para o próximo passo
    fireEvent.click(screen.getByRole('button', { name: 'Simular alvo ausente' }));
    expect(screen.getByTestId('joyride-mock')).toHaveAttribute('data-step-index', '1');

    // Pular salva no localStorage por usuário e fecha o tour
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();
  });

  it('não reabre automaticamente se usuário já viu o tour, mas reabre quando iniciarTour=true', () => {
    saveCookieConsent({ preferencias: false });
    saveTourState(10, { concluido: true });
    useSession.mockReturnValue({
      isAuthenticated: true,
      user: { id: 10, perfil: PERFIS.COORDENACAO, must_change_password: false },
    });

    const { unmount } = render(
      <MemoryRouter>
        <TutorialGuiado />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/painel/tecnico', state: { iniciarTour: true } }]}
      >
        <TutorialGuiado />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('joyride-mock')).toBeInTheDocument();
  });

  it('não abre quando o usuário desativou os tutoriais ou quando o módulo está desligado via env', () => {
    saveCookieConsent({ preferencias: false });
    setTourDisabled(10, true);
    useSession.mockReturnValue({
      isAuthenticated: true,
      user: { id: 10, perfil: PERFIS.DOCENTE, must_change_password: false },
    });

    const { unmount } = render(
      <MemoryRouter>
        <TutorialGuiado />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();
    unmount();

    setTourDisabled(10, false);
    env.tutoriaisAtivos = false;
    try {
      render(
        <MemoryRouter
          initialEntries={[{ pathname: '/painel/docente', state: { iniciarTour: true } }]}
        >
          <TutorialGuiado />
        </MemoryRouter>,
      );
      expect(screen.queryByTestId('joyride-mock')).not.toBeInTheDocument();
    } finally {
      env.tutoriaisAtivos = true;
    }
  });
});
