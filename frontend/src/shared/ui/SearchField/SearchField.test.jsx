import { fireEvent, render, screen } from '@testing-library/react';
import { SearchField } from './index.js';

describe('SearchField', () => {
  it('renderiza campo acessível, atualiza valor, limpa mantendo foco e envia com Enter', () => {
    const onChange = jest.fn();
    const onSubmit = jest.fn();

    render(
      <SearchField
        label="Buscar laboratórios"
        placeholder="Digite o nome..."
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );

    const input = screen.getByLabelText('Buscar laboratórios');
    fireEvent.change(input, { target: { value: 'Anatomia' } });
    expect(onChange).toHaveBeenCalledWith('Anatomia', expect.anything());
    expect(input).toHaveValue('Anatomia');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('Anatomia');

    const clearBtn = screen.getByRole('button', { name: 'Limpar busca' });
    fireEvent.click(clearBtn);
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('no modo expansível, abre ao clicar na lupa, limpa com Escape e recolhe devolvendo foco', () => {
    render(<SearchField expandable label="Pesquisar registros" />);

    const trigger = screen.getByRole('button', { name: 'Pesquisar registros' });
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    const input = screen.getByLabelText('Pesquisar registros');
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: 'SAU-2026' } });
    expect(input).toHaveValue('SAU-2026');

    // Primeiro Escape limpa o texto
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();

    // Segundo Escape fecha e devolve o foco ao botão da lupa
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pesquisar registros' })).toHaveFocus();
  });
});
