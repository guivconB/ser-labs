import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Switch } from './Switch.jsx';

describe('Switch (shared/ui)', () => {
  it('renderiza com role="switch", aria-checked correspondente e nome acessível pelo label', () => {
    render(<Switch checked={false} onChange={() => {}} label="Laboratório ativo" />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    expect(switchControl).toBeInTheDocument();
    expect(switchControl).toHaveAttribute('aria-checked', 'false');
  });

  it('exibe estado aria-checked="true" quando checked={true}', () => {
    render(<Switch checked={true} onChange={() => {}} label="Laboratório ativo" />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
  });

  it('alterna o valor ao clicar no botão do switch', () => {
    const onChange = jest.fn();
    render(<Switch checked={false} onChange={onChange} label="Laboratório ativo" />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    fireEvent.click(switchControl);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true, expect.anything());
  });

  it('alterna o valor ao clicar no texto do label', () => {
    const onChange = jest.fn();
    render(<Switch checked={true} onChange={onChange} label="Laboratório ativo" />);

    const labelText = screen.getByText('Laboratório ativo');
    fireEvent.click(labelText);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('funciona com o teclado usando a tecla Espaço', () => {
    const onChange = jest.fn();
    render(<Switch checked={false} onChange={onChange} label="Laboratório ativo" />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    fireEvent.keyDown(switchControl, { key: ' ' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true, expect.anything());
  });

  it('funciona com o teclado usando a tecla Enter', () => {
    const onChange = jest.fn();
    render(<Switch checked={true} onChange={onChange} label="Laboratório ativo" />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    fireEvent.keyDown(switchControl, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('não alterna quando disabled={true} (clique, label e teclado)', () => {
    const onChange = jest.fn();
    render(<Switch checked={false} onChange={onChange} label="Laboratório ativo" disabled />);

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    expect(switchControl).toBeDisabled();

    // Clique no botão
    fireEvent.click(switchControl);
    expect(onChange).not.toHaveBeenCalled();

    // Clique no label
    fireEvent.click(screen.getByText('Laboratório ativo'));
    expect(onChange).not.toHaveBeenCalled();

    // Tecla Espaço
    fireEvent.keyDown(switchControl, { key: ' ' });
    expect(onChange).not.toHaveBeenCalled();

    // Tecla Enter
    fireEvent.keyDown(switchControl, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('associa a descrição ao switch via aria-describedby', () => {
    render(
      <Switch
        checked={false}
        onChange={() => {}}
        label="Laboratório ativo"
        description="Define se este laboratório aceita novos agendamentos"
      />,
    );

    const switchControl = screen.getByRole('switch', { name: 'Laboratório ativo' });
    const description = screen.getByText('Define se este laboratório aceita novos agendamentos');

    expect(switchControl).toHaveAttribute('aria-describedby', description.id);
  });

  it('funciona em modo não controlado quando checked não é passado', () => {
    const onChange = jest.fn();
    render(<Switch defaultChecked={false} onChange={onChange} label="Modo autônomo" />);

    const switchControl = screen.getByRole('switch', { name: 'Modo autônomo' });
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(switchControl);
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
    expect(onChange).toHaveBeenCalledWith(true, expect.anything());
  });

  it('permite controle externo de estado', () => {
    function ControlledTest() {
      const [ativo, setAtivo] = useState(false);
      return (
        <Switch checked={ativo} onChange={(next) => setAtivo(next)} label="Controle de estado" />
      );
    }

    render(<ControlledTest />);
    const switchControl = screen.getByRole('switch', { name: 'Controle de estado' });
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(switchControl);
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
  });
});
