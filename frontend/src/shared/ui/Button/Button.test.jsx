import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Button } from './Button.jsx';

describe('Button', () => {
  it('renderiza igual sem props', () => {
    render(<Button>Entrar</Button>);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('ui-button', 'ui-button--primary', 'ui-button--md');
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute('aria-busy');
  });

  it('aplica a classe de cada variante e tamanho', () => {
    const { rerender } = render(<Button variant="outline">Ação</Button>);
    let button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--outline');

    rerender(<Button variant="ghost">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--ghost');

    rerender(<Button variant="danger">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--danger');

    rerender(<Button variant="light">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--light');

    rerender(<Button variant="primary">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--primary');

    rerender(<Button size="sm">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--sm');

    rerender(<Button size="md">Ação</Button>);
    button = screen.getByRole('button', { name: 'Ação' });
    expect(button).toHaveClass('ui-button--md');
  });

  it('loading desabilita e coloca aria-busy', () => {
    render(
      <Button loading icon={<span data-testid="custom-icon">★</span>}>
        Salvar
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Salvar' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('.ui-button__spinner')).toBeInTheDocument();
    expect(screen.queryByTestId('custom-icon')).not.toBeInTheDocument();
  });

  it('renderiza ícone à esquerda quando não está carregando', () => {
    render(<Button icon={<span data-testid="custom-icon">★</span>}>Com Ícone</Button>);

    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Com Ícone/ })).not.toBeDisabled();
  });

  it('com to renderiza um link do react-router-dom', () => {
    render(
      <MemoryRouter>
        <Button to="/login" variant="outline">
          Ir para Login
        </Button>
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: 'Ir para Login' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/login');
    expect(link).toHaveClass('ui-button', 'ui-button--outline');
    expect(link).not.toHaveAttribute('type');
    expect(link).not.toHaveAttribute('disabled');
  });

  it('repassa onClick quando clicado', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Confirmar</Button>);

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('repassa onClick no link quando informado', () => {
    const handleClick = jest.fn();
    render(
      <MemoryRouter>
        <Button to="/painel" onClick={handleClick}>
          Navegar
        </Button>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Navegar' }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('não dispara onClick quando desabilitado ou em loading', () => {
    const handleDisabledClick = jest.fn();
    const handleLoadingClick = jest.fn();

    const { rerender } = render(
      <Button disabled onClick={handleDisabledClick}>
        Desabilitado
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Desabilitado' }));
    expect(handleDisabledClick).not.toHaveBeenCalled();

    rerender(
      <Button loading onClick={handleLoadingClick}>
        Carregando
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Carregando' }));
    expect(handleLoadingClick).not.toHaveBeenCalled();
  });

  it('impede navegação e clique em link com to quando desabilitado mesmo com onClick e tabIndex', () => {
    const handleClick = jest.fn();
    render(
      <MemoryRouter>
        <Button to="/painel" disabled tabIndex={0} onClick={handleClick}>
          Link Bloqueado
        </Button>
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: 'Link Bloqueado' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabIndex', '-1');

    fireEvent.click(link);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('impede navegação e clique em link com to quando em loading', () => {
    const handleClick = jest.fn();
    render(
      <MemoryRouter>
        <Button to="/painel" loading onClick={handleClick}>
          Link Carregando
        </Button>
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: 'Link Carregando' });
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabIndex', '-1');

    fireEvent.click(link);
    expect(handleClick).not.toHaveBeenCalled();
  });
});
