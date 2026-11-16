import { fireEvent, render, screen } from '@testing-library/react';
import {
  A11Y_STORAGE_KEY,
  AccessibilityWidget,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
} from './AccessibilityWidget.jsx';

describe('AccessibilityWidget', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-high-contrast');
    document.documentElement.classList.remove('high-contrast');
    document.documentElement.style.removeProperty('--a11y-font-scale');
    document.documentElement.style.fontSize = '';
  });

  it('renderiza o botão flutuante e abre/fecha o menu de acessibilidade', () => {
    render(<AccessibilityWidget />);

    const trigger = screen.getByRole('button', { name: 'Opções de acessibilidade' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('dialog', { name: 'Menu de acessibilidade' }),
    ).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Menu de acessibilidade' })).toBeInTheDocument();

    // Fecha com Escape e devolve foco ao gatilho
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Menu de acessibilidade' }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('alterna o modo de alto contraste, aplica atributos no html e persiste no localStorage', () => {
    render(<AccessibilityWidget />);

    fireEvent.click(screen.getByRole('button', { name: 'Opções de acessibilidade' }));

    const switchContrast = screen.getByRole('switch', { name: 'Alto contraste' });
    expect(switchContrast).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-high-contrast');

    fireEvent.click(switchContrast);

    expect(switchContrast).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement).toHaveAttribute('data-high-contrast', 'true');
    expect(document.documentElement).toHaveClass('high-contrast');
    expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY))).toEqual({
      highContrast: true,
      fontScale: 100,
    });
  });

  it('aumenta e diminui o tamanho da fonte globalmente respeitando os limites e permite restaurar padrões', () => {
    render(<AccessibilityWidget />);

    fireEvent.click(screen.getByRole('button', { name: 'Opções de acessibilidade' }));

    const btnIncrease = screen.getByRole('button', { name: 'Aumentar tamanho da fonte' });
    const btnDecrease = screen.getByRole('button', { name: 'Diminuir tamanho da fonte' });
    const btnReset = screen.getByRole('button', { name: 'Restaurar padrões' });

    expect(btnReset).toBeDisabled();

    fireEvent.click(btnIncrease);
    expect(screen.getByText('110%')).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue('--a11y-font-scale')).toBe('1.10');
    expect(document.documentElement.style.fontSize).toBe('110%');
    expect(btnReset).not.toBeDisabled();

    // Vai até o limite máximo
    for (let s = 110; s < MAX_FONT_SCALE; s += 10) {
      fireEvent.click(btnIncrease);
    }
    expect(screen.getByText(`${MAX_FONT_SCALE}%`)).toBeInTheDocument();
    expect(btnIncrease).toBeDisabled();

    // Restaura padrões
    fireEvent.click(btnReset);
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue('--a11y-font-scale')).toBe('1');
    expect(document.documentElement.style.fontSize).toBe('100%');
    expect(btnReset).toBeDisabled();

    // Vai até o limite mínimo
    for (let s = 100; s > MIN_FONT_SCALE; s -= 10) {
      fireEvent.click(btnDecrease);
    }
    expect(screen.getByText(`${MIN_FONT_SCALE}%`)).toBeInTheDocument();
    expect(btnDecrease).toBeDisabled();
  });

  it('recupera preferências salvas no localStorage ao montar e fecha ao clicar fora ou no botão fechar', () => {
    window.localStorage.setItem(
      A11Y_STORAGE_KEY,
      JSON.stringify({ highContrast: true, fontScale: 120 }),
    );

    render(<AccessibilityWidget />);

    expect(document.documentElement).toHaveAttribute('data-high-contrast', 'true');
    expect(document.documentElement.style.fontSize).toBe('120%');

    fireEvent.click(screen.getByRole('button', { name: 'Opções de acessibilidade' }));
    expect(screen.getByText('120%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar menu de acessibilidade' }));
    expect(
      screen.queryByRole('dialog', { name: 'Menu de acessibilidade' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Opções de acessibilidade' }));
    fireEvent.mouseDown(document.body);
    expect(
      screen.queryByRole('dialog', { name: 'Menu de acessibilidade' }),
    ).not.toBeInTheDocument();
  });
});
