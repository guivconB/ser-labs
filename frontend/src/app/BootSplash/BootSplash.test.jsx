import { act, render, screen } from '@testing-library/react';
import { BOOT_SPLASH_FADE_MS, BootSplash } from './BootSplash.jsx';

describe('BootSplash', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('mostra a logo animada logo ao abrir, sem esperar nenhum atraso', () => {
    render(<BootSplash durationMs={1500} />);
    expect(screen.getByRole('status', { name: 'Carregando o SERLabs…' })).toBeInTheDocument();
  });

  it('continua visível durante todo o tempo mínimo e some depois do fade', () => {
    render(<BootSplash durationMs={1500} />);

    act(() => jest.advanceTimersByTime(1499));
    expect(screen.getByTestId('boot-splash')).not.toHaveClass('boot-splash--leaving');

    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByTestId('boot-splash')).toHaveClass('boot-splash--leaving');

    act(() => jest.advanceTimersByTime(BOOT_SPLASH_FADE_MS));
    expect(screen.queryByTestId('boot-splash')).not.toBeInTheDocument();
  });

  it('com durationMs 0 não renderiza nada', () => {
    render(<BootSplash durationMs={0} />);
    expect(screen.queryByTestId('boot-splash')).not.toBeInTheDocument();
  });
});
