import { act, render, screen } from '@testing-library/react';
import {
  DEFAULT_LOADING_DELAY_MS,
  DelayedLoadingScreen,
  LoadingScreen,
  useDelayedVisibility,
} from './index.js';

function mockMatchMedia(matches) {
  const listeners = new Set();
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: jest.fn((event, handler) => {
      if (event === 'change') listeners.add(handler);
    }),
    removeEventListener: jest.fn((event, handler) => {
      if (event === 'change') listeners.delete(handler);
    }),
    dispatchChange(nextMatches) {
      mediaQuery.matches = nextMatches;
      listeners.forEach((handler) => handler({ matches: nextMatches }));
    },
  };

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: jest.fn().mockReturnValue(mediaQuery),
  });

  return mediaQuery;
}

function DelayProbe({ active, delayMs }) {
  const visible = useDelayedVisibility(active, delayMs);
  return <div data-testid="delay-visible">{visible ? 'visivel' : 'oculto'}</div>;
}

describe('LoadingScreen (L1–L4)', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    jest.useRealTimers();
    if (originalMatchMedia === undefined) {
      delete window.matchMedia;
    } else {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('renderiza com role="status", aria-live="polite", texto acessível e as 7 esferas', () => {
    mockMatchMedia(false);
    const { container } = render(<LoadingScreen />);

    const status = screen.getByRole('status');
    expect(status).toBeInTheDocument();
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveAttribute('data-reduced-motion', 'false');
    expect(screen.getByText('Carregando…')).toBeInTheDocument();
    expect(screen.getByText('Carregando…')).toHaveClass('sr-only');
    expect(container.querySelectorAll('.ui-loading-screen__sphere')).toHaveLength(7);
  });

  it('desativa a animação e exibe o texto visível quando prefers-reduced-motion está ativo', () => {
    mockMatchMedia(true);
    render(<LoadingScreen label="Preparando painel…" />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('data-reduced-motion', 'true');
    expect(status).toHaveClass('ui-loading-screen--reduced-motion');

    const label = screen.getByText('Preparando painel…');
    expect(label).toBeVisible();
    expect(label).not.toHaveClass('sr-only');
  });

  it('reage à mudança dinâmica de prefers-reduced-motion', () => {
    const mq = mockMatchMedia(false);
    render(<LoadingScreen />);

    expect(screen.getByRole('status')).toHaveAttribute('data-reduced-motion', 'false');
    act(() => {
      mq.dispatchChange(true);
    });
    expect(screen.getByRole('status')).toHaveAttribute('data-reduced-motion', 'true');
    expect(screen.getByText('Carregando…')).not.toHaveClass('sr-only');
  });

  it('respeita o atraso mínimo (~300 ms) antes de aparecer para evitar piscar', () => {
    jest.useFakeTimers();
    mockMatchMedia(false);

    render(<DelayedLoadingScreen />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(DEFAULT_LOADING_DELAY_MS - 1);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('cancela o timer se desmontar antes do atraso mínimo', () => {
    jest.useFakeTimers();
    mockMatchMedia(false);

    const { unmount } = render(<DelayedLoadingScreen />);
    act(() => {
      jest.advanceTimersByTime(150);
    });
    unmount();

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('useDelayedVisibility reinicia o atraso quando active alterna de false para true', () => {
    jest.useFakeTimers();
    const { rerender } = render(<DelayProbe active delayMs={300} />);

    expect(screen.getByTestId('delay-visible')).toHaveTextContent('oculto');
    act(() => jest.advanceTimersByTime(300));
    expect(screen.getByTestId('delay-visible')).toHaveTextContent('visivel');

    rerender(<DelayProbe active={false} delayMs={300} />);
    expect(screen.getByTestId('delay-visible')).toHaveTextContent('oculto');

    rerender(<DelayProbe active delayMs={300} />);
    expect(screen.getByTestId('delay-visible')).toHaveTextContent('oculto');
    act(() => jest.advanceTimersByTime(300));
    expect(screen.getByTestId('delay-visible')).toHaveTextContent('visivel');
  });
});
