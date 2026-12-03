import { render, screen } from '@testing-library/react';
import { ICON_NAMES, Icon } from './index.js';

describe('Icon', () => {
  it('renderiza todos os ícones catalogados como decorativos por padrão', () => {
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      unmount();
    }
  });

  it('expõe role="img" quando recebe title acessível', () => {
    render(<Icon name="info" title="Informações" />);
    expect(screen.getByRole('img', { name: 'Informações' })).toBeInTheDocument();
  });

  it('retorna null para nome desconhecido', () => {
    const { container } = render(<Icon name="inexistente" />);
    expect(container.firstChild).toBeNull();
  });
});
