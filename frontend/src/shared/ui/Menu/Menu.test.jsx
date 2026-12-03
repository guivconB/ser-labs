import { fireEvent, render, screen } from '@testing-library/react';
import { Menu, Popover } from './index.js';

describe('Menu', () => {
  it('navega com setas, Home/End, prende o foco com Tab/Shift+Tab e devolve foco no Escape', () => {
    const onEditar = jest.fn();
    const onExcluir = jest.fn();

    render(
      <div>
        <Menu
          triggerLabel="Ações do registro"
          items={[
            { id: 'editar', label: 'Editar', onSelect: onEditar },
            { id: 'desabilitado', label: 'Desabilitado', disabled: true, onSelect: jest.fn() },
            { id: 'duplicar', label: 'Duplicar', onSelect: jest.fn() },
            { id: 'excluir', label: 'Excluir', danger: true, onSelect: onExcluir },
          ]}
        />
        <button type="button">Fora do menu</button>
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Ações do registro' });
    trigger.focus();

    // Abre via seta para baixo focando o primeiro item habilitado
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const menu = screen.getByRole('menu', { name: 'Ações do registro' });
    const itemEditar = screen.getByRole('menuitem', { name: 'Editar' });
    const itemDuplicar = screen.getByRole('menuitem', { name: 'Duplicar' });
    const itemExcluir = screen.getByRole('menuitem', { name: 'Excluir' });

    expect(itemEditar).toHaveFocus();

    // Seta para baixo pula o item desabilitado
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(itemDuplicar).toHaveFocus();

    // End vai para o último item
    fireEvent.keyDown(menu, { key: 'End' });
    expect(itemExcluir).toHaveFocus();

    // Tab fica preso dentro do menu (volta ao primeiro)
    fireEvent.keyDown(menu, { key: 'Tab' });
    expect(itemEditar).toHaveFocus();

    // Shift+Tab fica preso dentro do menu (vai ao último)
    fireEvent.keyDown(menu, { key: 'Tab', shiftKey: true });
    expect(itemExcluir).toHaveFocus();

    // Home volta para o primeiro
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(itemEditar).toHaveFocus();

    // Escape fecha o menu e devolve foco ao gatilho
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('abre focando o último item com ArrowUp, executa onSelect e fecha ao clicar fora', () => {
    const onExcluir = jest.fn();

    render(
      <div>
        <Menu
          triggerLabel="Mais opções"
          items={[
            { id: 'ver', label: 'Ver', onSelect: jest.fn() },
            { id: 'excluir', label: 'Excluir', onSelect: onExcluir },
          ]}
        />
        <button type="button">Botão externo</button>
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Mais opções' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('menuitem', { name: 'Excluir' })).toHaveFocus();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    expect(onExcluir).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    // Reabre e fecha ao clicar fora
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Botão externo' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('Popover', () => {
  it('abre, prende foco com Tab, fecha com Escape devolvendo foco e fecha ao clicar fora', () => {
    render(
      <div>
        <Popover triggerLabel="Ajuda" ariaLabel="Ajuda rápida">
          {({ close }) => (
            <div>
              <button type="button">Ação 1</button>
              <button type="button" onClick={close}>
                Fechar ajuda
              </button>
            </div>
          )}
        </Popover>
        <button type="button">Elemento externo</button>
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Ajuda' });
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Ajuda rápida' });
    const btn1 = screen.getByRole('button', { name: 'Ação 1' });
    const btn2 = screen.getByRole('button', { name: 'Fechar ajuda' });
    expect(btn1).toHaveFocus();

    // Shift+Tab no primeiro elemento envolve para o último (foco preso)
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(btn2).toHaveFocus();

    // Tab no último envolve para o primeiro
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(btn1).toHaveFocus();

    // Escape fecha e devolve foco
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    // Clique fora fecha
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Elemento externo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
