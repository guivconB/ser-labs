import { fireEvent, render, screen } from '@testing-library/react';
import { IconButton } from './index.js';

describe('IconButton', () => {
  it('renderiza botão acessível por aria-label e dispara onClick', () => {
    const onClick = jest.fn();
    render(<IconButton icon="bell" aria-label="Abrir notificações" onClick={onClick} />);

    const button = screen.getByRole('button', { name: 'Abrir notificações' });
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('type', 'button');

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('suporta badge decorativo, formato quadrado e estado desabilitado', () => {
    const onClick = jest.fn();
    render(
      <IconButton
        icon="info"
        aria-label="Informações (3 avisos)"
        shape="square"
        variant="outline"
        badge={3}
        disabled
        onClick={onClick}
      />,
    );

    const button = screen.getByRole('button', { name: 'Informações (3 avisos)' });
    expect(button).toBeDisabled();
    expect(button).toHaveClass('ui-icon-button--square', 'ui-icon-button--outline');
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('aceita foco via teclado e preserva propriedades ARIA', () => {
    render(
      <IconButton icon="search" aria-label="Buscar" aria-expanded="false" aria-haspopup="dialog" />,
    );

    const button = screen.getByRole('button', { name: 'Buscar' });
    button.focus();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
  });

  it('emite aviso em desenvolvimento quando aria-label é omitido', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<IconButton icon="plus" />);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('aria-label'));
    warnSpy.mockRestore();
  });
});
