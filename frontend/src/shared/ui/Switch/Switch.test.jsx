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

  it('tem nome acessível "Turma ativa" quando configurado via aria-label sem label visual', () => {
    render(<Switch aria-label="Turma ativa" checked={false} onChange={() => {}} />);

    const switchControl = screen.getByRole('switch', { name: 'Turma ativa' });
    expect(switchControl).toBeInTheDocument();
    expect(switchControl).not.toHaveAttribute('aria-labelledby');
    expect(document.querySelector('label')).not.toBeInTheDocument();
  });

  it('render + 2 rerenders sem label/aria-label geram no máximo 1 console.warn; com label, nenhum', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { rerender } = render(<Switch checked={false} onChange={() => {}} />);
    rerender(<Switch checked={true} onChange={() => {}} />);
    rerender(<Switch checked={false} onChange={() => {}} />);

    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockClear();

    const { rerender: rerenderWithLabel } = render(
      <Switch checked={false} onChange={() => {}} label="Ativo" />,
    );
    rerenderWithLabel(<Switch checked={true} onChange={() => {}} label="Ativo" />);
    rerenderWithLabel(<Switch checked={false} onChange={() => {}} label="Ativo" />);

    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('compõe aria-describedby do consumidor com a description resultando nos dois ids', () => {
    render(
      <Switch
        label="Turma ativa"
        description="Descrição detalhada da turma"
        aria-describedby="erro-validacao"
        checked={false}
        onChange={() => {}}
      />,
    );

    const switchControl = screen.getByRole('switch', { name: 'Turma ativa' });
    const description = screen.getByText('Descrição detalhada da turma');

    expect(switchControl).toHaveAttribute('aria-describedby', `erro-validacao ${description.id}`);
  });

  it('com name="ativa", o input hidden acompanha o valor', () => {
    const { rerender } = render(
      <Switch name="ativa" checked={false} onChange={() => {}} label="Turma ativa" />,
    );

    const hiddenInput = document.querySelector('input[type="hidden"][name="ativa"]');
    expect(hiddenInput).toBeInTheDocument();
    expect(hiddenInput).toHaveValue('false');

    rerender(<Switch name="ativa" checked={true} onChange={() => {}} label="Turma ativa" />);
    expect(hiddenInput).toHaveValue('true');
  });

  it('com name e value customizado, o input hidden usa o value quando ligado e "false" quando desligado', () => {
    const { rerender } = render(
      <Switch
        name="notificacoes"
        value="habilitadas"
        checked={false}
        onChange={() => {}}
        label="Notificações"
      />,
    );

    const hiddenInput = document.querySelector('input[type="hidden"][name="notificacoes"]');
    expect(hiddenInput).toBeInTheDocument();
    expect(hiddenInput).toHaveValue('false');

    rerender(
      <Switch
        name="notificacoes"
        value="habilitadas"
        checked={true}
        onChange={() => {}}
        label="Notificações"
      />,
    );
    expect(hiddenInput).toHaveValue('habilitadas');
  });

  it('garante que props espalhadas não sobrescrevem role nem aria-checked, e repassa onClick', () => {
    const customOnClick = jest.fn();
    const onChange = jest.fn();

    render(
      <Switch
        label="Item protegido"
        checked={false}
        onChange={onChange}
        role="checkbox"
        aria-checked="invalid"
        onClick={customOnClick}
      />,
    );

    const switchControl = screen.getByRole('switch', { name: 'Item protegido' });
    expect(switchControl).toBeInTheDocument();
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(switchControl);
    expect(customOnClick).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true, expect.anything());
  });

  it('repassa onClick e onKeyDown ao consumidor e respeita defaultPrevented', () => {
    const onClick = jest.fn((e) => e.preventDefault());
    const onChange = jest.fn();

    render(<Switch label="Prevenido" checked={false} onChange={onChange} onClick={onClick} />);
    const switchControl = screen.getByRole('switch', { name: 'Prevenido' });

    fireEvent.click(switchControl);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();

    const onKeyDown = jest.fn((e) => e.preventDefault());
    render(
      <Switch label="Prevenido Tecla" checked={false} onChange={onChange} onKeyDown={onKeyDown} />,
    );
    const switchTecla = screen.getByRole('switch', { name: 'Prevenido Tecla' });

    fireEvent.keyDown(switchTecla, { key: ' ' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
