import { render, screen } from '@testing-library/react';
import { Footer } from './Footer.jsx';

describe('Footer', () => {
  it('mostra a logo da instituição e a identificação do sistema', () => {
    render(<Footer />);

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'UNINASSAU' })).toBeInTheDocument();
    expect(screen.getByText(/SERLabs · Agendamento de laboratórios/)).toBeInTheDocument();
  });

  it('mostra o ano corrente', () => {
    render(<Footer />);

    expect(screen.getByText(new RegExp(`© ${new Date().getFullYear()}`))).toBeInTheDocument();
  });

  it('aceita classe extra para posicionamento', () => {
    render(<Footer className="extra" />);

    expect(screen.getByRole('contentinfo')).toHaveClass('ui-footer', 'extra');
  });
});
