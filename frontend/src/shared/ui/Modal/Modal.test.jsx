import { createRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Modal } from './Modal.jsx';

describe('Modal (shared/ui)', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('não renderiza nada quando open={false}', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Título do Teste">
        <p>Conteúdo interno</p>
      </Modal>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Conteúdo interno')).not.toBeInTheDocument();
  });

  it('tem role="dialog", aria-modal="true" e nome acessível pelo título', () => {
    render(
      <Modal
        open
        onClose={() => {}}
        title="Título do Teste"
        description="Descrição detalhada do modal"
      >
        <p>Conteúdo interno</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Título do Teste' });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Descrição detalhada do modal')).toBeInTheDocument();
    expect(dialog).toHaveAttribute(
      'aria-describedby',
      screen.getByText('Descrição detalhada do modal').id,
    );
  });

  it('chama onClose ao pressionar a tecla Escape', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título">
        <p>Conteúdo</p>
      </Modal>,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('chama onClose ao clicar no botão de fechar (×)', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título">
        <p>Conteúdo</p>
      </Modal>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fechar janela' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('chama onClose ao clicar no fundo com closeOnBackdrop={true}', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título" closeOnBackdrop>
        <p>Conteúdo</p>
      </Modal>,
    );

    const backdrop = document.querySelector('.ui-modal__backdrop');
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('não chama onClose ao clicar dentro do painel do modal', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título" closeOnBackdrop>
        <button type="button">Ação Interna</button>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);

    const internalBtn = screen.getByRole('button', { name: 'Ação Interna' });
    fireEvent.mouseDown(internalBtn);
    fireEvent.click(internalBtn);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('não fecha se o mousedown começou dentro do painel e foi solto no fundo (arrastar seleção)', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título" closeOnBackdrop>
        <p>Texto selecionável</p>
      </Modal>,
    );

    const text = screen.getByText('Texto selecionável');
    const backdrop = document.querySelector('.ui-modal__backdrop');

    // Mousedown dentro do painel, depois click no backdrop
    fireEvent.mouseDown(text);
    fireEvent.click(backdrop);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('não fecha se o mousedown foi no fundo mas o mouseup foi solto dentro do painel', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título" closeOnBackdrop>
        <p>Conteúdo</p>
      </Modal>,
    );

    const backdrop = document.querySelector('.ui-modal__backdrop');
    const dialog = screen.getByRole('dialog');

    fireEvent.mouseDown(backdrop);
    fireEvent.mouseUp(dialog);
    fireEvent.click(document.querySelector('.ui-modal'));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('não fecha ao clicar no fundo quando closeOnBackdrop={false}', () => {
    const onClose = jest.fn();
    render(
      <Modal open onClose={onClose} title="Título" closeOnBackdrop={false}>
        <p>Conteúdo</p>
      </Modal>,
    );

    const backdrop = document.querySelector('.ui-modal__backdrop');
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('move o foco para initialFocusRef ao abrir e restaura ao fechar', () => {
    const inputRef = createRef();

    function TestHost() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" id="trigger-btn" onClick={() => setOpen(true)}>
            Abrir
          </button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Título"
            initialFocusRef={inputRef}
          >
            <input ref={inputRef} placeholder="Campo inicial" />
          </Modal>
        </div>
      );
    }

    const { unmount } = render(<TestHost />);
    const trigger = screen.getByRole('button', { name: 'Abrir' });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);

    const input = screen.getByPlaceholderText('Campo inicial');
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(trigger);

    unmount();
  });

  it('mantém o foco preso dentro do modal ao navegar com Tab e Shift+Tab', () => {
    render(
      <Modal open onClose={() => {}} title="Título" footer={<button type="button">Salvar</button>}>
        <button type="button">Primeiro</button>
      </Modal>,
    );

    const closeBtn = screen.getByRole('button', { name: 'Fechar janela' });
    const primeiroBtn = screen.getByRole('button', { name: 'Primeiro' });
    const salvarBtn = screen.getByRole('button', { name: 'Salvar' });

    // Foco inicial vai para o primeiro elemento focável (botão Fechar janela)
    expect(document.activeElement).toBe(closeBtn);

    // Ao estar no último elemento (salvarBtn) e pressionar Tab, volta para o primeiro (closeBtn)
    salvarBtn.focus();
    expect(document.activeElement).toBe(salvarBtn);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    // Ao estar no primeiro elemento (closeBtn) e pressionar Shift+Tab, vai para o último (salvarBtn)
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(salvarBtn);

    // Navegação normal entre elementos
    primeiroBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    // Tab intermediário não previne evento default, segue o fluxo normal
    expect(document.activeElement).toBe(primeiroBtn);
  });

  it('trava o scroll do body enquanto aberto e restaura o valor original ao fechar', () => {
    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <Modal open onClose={() => {}} title="Título">
        <p>Conteúdo</p>
      </Modal>,
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Modal open={false} onClose={() => {}} title="Título">
        <p>Conteúdo</p>
      </Modal>,
    );

    expect(document.body.style.overflow).toBe('auto');
  });

  it('renderiza aside e footer quando fornecidos', () => {
    render(
      <Modal
        open
        onClose={() => {}}
        title="Título"
        aside={<div data-testid="modal-aside">Card lateral</div>}
        footer={<div data-testid="modal-footer">Ações</div>}
      >
        <p>Conteúdo principal</p>
      </Modal>,
    );

    expect(screen.getByTestId('modal-aside')).toHaveTextContent('Card lateral');
    expect(screen.getByTestId('modal-footer')).toHaveTextContent('Ações');
  });
});
