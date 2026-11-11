import { render, screen } from '@testing-library/react';
import { TurnoDots } from './TurnoDots.jsx';

describe('TurnoDots (entities/reserva)', () => {
  it('não renderiza nada se turnos for nulo ou inválido', () => {
    const { container } = render(<TurnoDots turnos={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza as 3 esferas com as classes e texto acessível correspondentes', () => {
    render(
      <TurnoDots
        turnos={{
          MANHA: 'LIVRE',
          TARDE: 'QUASE_OCUPADO',
          NOITE: 'OCUPADO',
        }}
      />,
    );

    const desc = screen.getByText(/Turnos: Manhã livre, Tarde quase ocupada, Noite ocupada\./i);
    expect(desc).toBeInTheDocument();
    expect(document.querySelector('.turno-dots__dot--livre')).toBeInTheDocument();
    expect(document.querySelector('.turno-dots__dot--quase-ocupado')).toBeInTheDocument();
    expect(document.querySelector('.turno-dots__dot--ocupado')).toBeInTheDocument();
  });
});
