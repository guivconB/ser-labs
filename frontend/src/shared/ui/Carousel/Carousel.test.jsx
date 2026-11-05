import { fireEvent, render, screen } from '@testing-library/react';
import { Carousel } from './Carousel.jsx';

describe('Carousel (Bloco C2)', () => {
  it('renderiza os itens e navega pelas setas e teclado', () => {
    render(
      <Carousel ariaLabel="Lista de testes" step={300}>
        <div>Item 1</div>
        <div>Item 2</div>
      </Carousel>,
    );

    expect(screen.getByRole('region', { name: 'Lista de testes' })).toBeInTheDocument();
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();

    const prevBtn = screen.getByRole('button', { name: 'Anterior em Lista de testes' });
    const nextBtn = screen.getByRole('button', { name: 'Próximo em Lista de testes' });

    fireEvent.click(nextBtn);
    fireEvent.click(prevBtn);

    const track = screen.getByText('Item 1').parentElement;
    fireEvent.keyDown(track, { key: 'ArrowRight' });
    fireEvent.keyDown(track, { key: 'ArrowLeft' });
  });
});
