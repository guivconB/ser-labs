import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialog } from './ConfirmDialog.jsx';

describe('ConfirmDialog (shared/ui)', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('não renderiza nada quando open={false}', () => {
    render(
      <ConfirmDialog
        open={false}
        title="Desativar usuário"
        message="Deseja desativar?"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renderiza título, mensagem e botões quando open={true}', () => {
    render(
      <ConfirmDialog
        open
        title="Desativar usuário"
        message="Tem certeza que deseja desativar este usuário?"
        confirmLabel="Sim, desativar"
        cancelLabel="Voltar"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Desativar usuário' })).toBeInTheDocument();
    expect(screen.getByText('Tem certeza que deseja desativar este usuário?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sim, desativar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
  });

  it('na variante danger (padrão), o foco inicial vai para "Cancelar"', () => {
    render(
      <ConfirmDialog
        open
        title="Desativar usuário"
        message="Tem certeza?"
        confirmLabel="Desativar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    const cancelButton = screen.getByRole('button', { name: 'Cancelar' });
    expect(document.activeElement).toBe(cancelButton);
  });

  it('em variante não-danger, o foco inicial vai para "Confirmar"', () => {
    render(
      <ConfirmDialog
        open
        title="Confirmar alteração"
        message="Prosseguir?"
        confirmLabel="Salvar"
        cancelLabel="Cancelar"
        variant="primary"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    const confirmButton = screen.getByRole('button', { name: 'Salvar' });
    expect(document.activeElement).toBe(confirmButton);
  });

  it('chama onCancel ao clicar em Cancelar', () => {
    const onCancel = jest.fn();
    render(
      <ConfirmDialog
        open
        title="Confirmação"
        message="Deseja continuar?"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('chama onConfirm ao clicar em Confirmar', () => {
    const onConfirm = jest.fn();
    render(
      <ConfirmDialog
        open
        title="Confirmação"
        message="Deseja continuar?"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('desabilita os botões durante o loading', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    render(
      <ConfirmDialog
        open
        loading
        title="Desativando"
        message="Aguarde..."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const cancelButton = screen.getByRole('button', { name: 'Cancelar' });
    const confirmButton = screen.getByRole('button', { name: 'Confirmar' });

    expect(cancelButton).toBeDisabled();
    expect(confirmButton).toBeDisabled();
    expect(confirmButton).toHaveAttribute('aria-busy', 'true');

    fireEvent.click(cancelButton);
    expect(onCancel).not.toHaveBeenCalled();
  });
});
