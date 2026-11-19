import { render, screen } from '@testing-library/react';
import { Stepper } from './Stepper.jsx';

const STEPS = ['Turma', 'Laboratório', 'Data e hora', 'Revisão'];

describe('Stepper', () => {
  it('renderiza uma lista ordenada com os passos informados e aria-label padrão', () => {
    render(<Stepper steps={STEPS} current={0} />);

    const list = screen.getByRole('list', { name: 'Progresso' });
    expect(list).toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
  });

  it('ariaLabel personalizado vira o nome acessível da lista', () => {
    render(<Stepper steps={STEPS} current={0} ariaLabel="Progresso do agendamento" />);

    expect(screen.getByRole('list', { name: 'Progresso do agendamento' })).toBeInTheDocument();
  });

  it('aplica aria-current="step" apenas no passo atual', () => {
    const { rerender } = render(<Stepper steps={STEPS} current={1} />);

    const items = screen.getAllByRole('listitem');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[2]).not.toHaveAttribute('aria-current');
    expect(items[3]).not.toHaveAttribute('aria-current');

    // Ao mudar para o passo 2
    rerender(<Stepper steps={STEPS} current={2} />);
    expect(items[1]).not.toHaveAttribute('aria-current');
    expect(items[2]).toHaveAttribute('aria-current', 'step');
  });

  it('inclui texto acessível indicando o estado nos passos certos ("concluído" e "atual")', () => {
    render(<Stepper steps={STEPS} current={1} />);

    expect(screen.getByText('Passo 1 de 4: Turma, concluído')).toBeInTheDocument();
    expect(screen.getByText('Passo 2 de 4: Laboratório, atual')).toBeInTheDocument();
    expect(screen.getByText('Passo 3 de 4: Data e hora')).toBeInTheDocument();
    expect(screen.getByText('Passo 4 de 4: Revisão')).toBeInTheDocument();
  });

  it('passos com nomes repetidos não geram aviso de key no console', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<Stepper steps={['Etapa', 'Etapa', 'Etapa']} current={0} />);

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('passo atual tem classe e atributo visual próprio diferente do concluído', () => {
    const { container } = render(<Stepper steps={STEPS} current={1} />);
    const items = screen.getAllByRole('listitem');

    expect(items[0]).toHaveClass('ui-stepper__step--completed');
    expect(items[1]).toHaveClass('ui-stepper__step--current');
    expect(items[2]).toHaveClass('ui-stepper__step--upcoming');

    const bars = container.querySelectorAll('.ui-stepper__bar');
    expect(bars[0]).toHaveClass('ui-stepper__bar--completed');
    expect(bars[1]).toHaveClass('ui-stepper__bar--current');
    expect(bars[2]).toHaveClass('ui-stepper__bar--upcoming');
  });

  it('exibe labels visíveis quando showLabels=true', () => {
    render(<Stepper steps={STEPS} current={1} showLabels />);

    const visibleLabel = screen.getByText('Laboratório', { selector: '.ui-stepper__label' });
    expect(visibleLabel).toBeInTheDocument();
    expect(visibleLabel).toHaveAttribute('aria-hidden', 'true');
  });

  it('não exibe labels visíveis quando showLabels=false (padrão)', () => {
    const { container } = render(<Stepper steps={STEPS} current={1} />);

    const labels = container.querySelectorAll('.ui-stepper__label');
    expect(labels).toHaveLength(0);
  });

  it('lida graciosamente com índices fora dos limites', () => {
    const { rerender } = render(<Stepper steps={STEPS} current={-5} />);
    let items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveAttribute('aria-current', 'step');

    rerender(<Stepper steps={STEPS} current={99} />);
    items = screen.getAllByRole('listitem');
    expect(items[3]).toHaveAttribute('aria-current', 'step');
  });
});
