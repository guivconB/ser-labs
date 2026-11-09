import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TextArea } from './TextArea.jsx';

describe('TextArea', () => {
  it('renderiza o label associado ao textarea', () => {
    render(<TextArea label="Comentário do agendamento" />);

    const textarea = screen.getByLabelText('Comentário do agendamento');
    expect(textarea).toBeInTheDocument();
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea).toHaveClass('ui-field__control', 'ui-field__control--textarea');
    expect(textarea).toHaveAttribute('rows', '4');
  });

  it('exibe erro com role="alert" e marca o campo com aria-invalid', () => {
    render(
      <TextArea label="Justificativa" error="A justificativa deve ter no mínimo 20 caracteres" />,
    );

    const textarea = screen.getByLabelText('Justificativa');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('A justificativa deve ter no mínimo 20 caracteres');
    expect(alert).toHaveClass('ui-field__error');

    const errorId = alert.getAttribute('id');
    expect(textarea).toHaveAttribute('aria-describedby', errorId);
  });

  it('exibe e atualiza o contador de caracteres ao digitar', () => {
    render(<TextArea label="Descrição" maxLength={200} showCount />);

    const textarea = screen.getByLabelText('Descrição');
    expect(screen.getByText('0/200')).toBeInTheDocument();

    fireEvent.change(textarea, {
      target: { value: 'Ambiente com computadores' },
    });
    expect(screen.getByText('25/200')).toBeInTheDocument();

    const counter = screen.getByText('25/200');
    expect(textarea.getAttribute('aria-describedby')).toContain(counter.getAttribute('id'));
  });

  it('suporta contador com valor controlado', () => {
    function ControlledTextArea() {
      const [text, setText] = useState('Texto inicial');
      return (
        <TextArea
          label="Feedback"
          maxLength={100}
          showCount
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      );
    }

    render(<ControlledTextArea />);

    const textarea = screen.getByLabelText('Feedback');
    expect(screen.getByText('13/100')).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'Novo feedback maior' } });
    expect(screen.getByText('19/100')).toBeInTheDocument();
  });

  it('suporta contador com defaultValue não controlado', () => {
    render(<TextArea label="Observações" maxLength={50} showCount defaultValue="Teste inicial" />);

    expect(screen.getByText('13/50')).toBeInTheDocument();
  });

  it('atualiza o contador no modo não controlado mesmo quando onChange externo é passado', () => {
    const handleExternalChange = jest.fn();
    render(
      <TextArea
        label="Comentário"
        maxLength={100}
        showCount
        defaultValue="Oi"
        onChange={handleExternalChange}
      />,
    );

    const textarea = screen.getByLabelText('Comentário');
    expect(screen.getByText('2/100')).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'Oi mundo' } });

    expect(handleExternalChange).toHaveBeenCalledTimes(1);
    expect(screen.getByText('8/100')).toBeInTheDocument();
  });

  it('associa aria-describedby tanto ao erro quanto ao contador e preserva aria-describedby externo', () => {
    render(
      <TextArea
        label="Mensagem"
        error="Campo obrigatório"
        maxLength={150}
        showCount
        aria-describedby="dica-externa"
      />,
    );

    const textarea = screen.getByLabelText('Mensagem');
    const alert = screen.getByRole('alert');
    const counter = screen.getByText('0/150');

    const describedBy = textarea.getAttribute('aria-describedby');
    expect(describedBy).toContain('dica-externa');
    expect(describedBy).toContain(alert.getAttribute('id'));
    expect(describedBy).toContain(counter.getAttribute('id'));
  });

  it('hideLabel oculta visualmente mas mantém o label acessível', () => {
    render(<TextArea label="Rótulo oculto" hideLabel />);

    const textarea = screen.getByLabelText('Rótulo oculto');
    expect(textarea).toBeInTheDocument();

    const labelElement = screen.getByText('Rótulo oculto');
    expect(labelElement).toHaveClass('sr-only');
    expect(labelElement).not.toHaveClass('ui-field__label');
  });

  it('repassa props extras e customiza rows e id', () => {
    render(
      <TextArea label="Detalhes" id="meu-campo-id" rows={8} placeholder="Digite os detalhes..." />,
    );

    const textarea = screen.getByLabelText('Detalhes');
    expect(textarea).toHaveAttribute('id', 'meu-campo-id');
    expect(textarea).toHaveAttribute('rows', '8');
    expect(textarea).toHaveAttribute('placeholder', 'Digite os detalhes...');
  });
});
