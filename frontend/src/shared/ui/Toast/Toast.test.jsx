import { act } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider, useToast } from './index.js';

function ConsumerComponent({ onReady }) {
  const toast = useToast();
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          const id = toast.success('Operação realizada com sucesso!');
          onReady?.(id);
        }}
      >
        Disparar Sucesso
      </button>
      <button
        type="button"
        onClick={() => {
          const id = toast.error('Ocorreu um erro grave.');
          onReady?.(id);
        }}
      >
        Disparar Erro
      </button>
      <button
        type="button"
        onClick={() => {
          const id = toast.info('Aviso informativo.');
          onReady?.(id);
        }}
      >
        Disparar Info
      </button>
      <button
        type="button"
        onClick={() => {
          toast.show({ message: 'Toast customizado', duration: 1500 });
        }}
      >
        Disparar Custom
      </button>
    </div>
  );
}

function renderWithToast(ui) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

describe('Toast e useToast (shared/ui)', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('a região role="status" fica sempre no DOM mesmo sem toasts', () => {
    renderWithToast(<div>Conteúdo</div>);

    const region = screen.getByRole('status');
    expect(region).toBeInTheDocument();
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toBeEmptyDOMElement();
  });

  it('toast.success exibe mensagem na região role="status"', () => {
    renderWithToast(<ConsumerComponent />);

    fireEvent.click(screen.getByRole('button', { name: 'Disparar Sucesso' }));

    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('Operação realizada com sucesso!');
  });

  it('some sozinho depois do tempo padrão (4000ms para success)', () => {
    jest.useFakeTimers();

    renderWithToast(<ConsumerComponent />);

    fireEvent.click(screen.getByRole('button', { name: 'Disparar Sucesso' }));
    expect(screen.getByText('Operação realizada com sucesso!')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(3999);
    });
    expect(screen.getByText('Operação realizada com sucesso!')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Operação realizada com sucesso!')).not.toBeInTheDocument();
  });

  it('toast.error usa 6000ms como tempo padrão', () => {
    jest.useFakeTimers();

    renderWithToast(<ConsumerComponent />);

    fireEvent.click(screen.getByRole('button', { name: 'Disparar Erro' }));
    expect(screen.getByText('Ocorreu um erro grave.')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(4000);
    });
    // Ainda deve estar visível após 4000ms
    expect(screen.getByText('Ocorreu um erro grave.')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    // Some após os 6000ms completos
    expect(screen.queryByText('Ocorreu um erro grave.')).not.toBeInTheDocument();
  });

  it('toast.dismiss fecha o aviso antes do tempo expirar', () => {
    let toastId = null;

    function DismissHost() {
      const toast = useToast();
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              toastId = toast.info('Mensagem para fechar');
            }}
          >
            Abrir
          </button>
          <button
            type="button"
            onClick={() => {
              toast.dismiss(toastId);
            }}
          >
            Fechar Manual
          </button>
        </div>
      );
    }

    renderWithToast(<DismissHost />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByText('Mensagem para fechar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar Manual' }));
    expect(screen.queryByText('Mensagem para fechar')).not.toBeInTheDocument();
  });

  it('o botão de fechar (×) do aviso com aria-label fecha o toast', () => {
    renderWithToast(<ConsumerComponent />);

    fireEvent.click(screen.getByRole('button', { name: 'Disparar Info' }));
    expect(screen.getByText('Aviso informativo.')).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: 'Fechar aviso' });
    fireEvent.click(closeBtn);

    expect(screen.queryByText('Aviso informativo.')).not.toBeInTheDocument();
  });

  it('mantém no máximo 3 visíveis, removendo o mais antigo ao receber o 4º', () => {
    function MultiHost() {
      const toast = useToast();
      return (
        <button
          type="button"
          onClick={() => {
            toast.info('Toast 1');
            toast.info('Toast 2');
            toast.info('Toast 3');
            toast.info('Toast 4');
          }}
        >
          Disparar 4
        </button>
      );
    }

    renderWithToast(<MultiHost />);

    fireEvent.click(screen.getByRole('button', { name: 'Disparar 4' }));

    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument();
    expect(screen.getByText('Toast 2')).toBeInTheDocument();
    expect(screen.getByText('Toast 3')).toBeInTheDocument();
    expect(screen.getByText('Toast 4')).toBeInTheDocument();
  });

  it('useToast fora do ToastProvider lança erro com mensagem clara', () => {
    // Silencia console.error do React para erro esperado
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    function InvalidComponent() {
      useToast();
      return null;
    }

    expect(() => render(<InvalidComponent />)).toThrow(
      'useToast deve ser usado dentro de um ToastProvider',
    );

    consoleError.mockRestore();
  });
});
