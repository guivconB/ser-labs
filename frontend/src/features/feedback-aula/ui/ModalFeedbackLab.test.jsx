import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { ModalFeedbackLab } from './ModalFeedbackLab.jsx';

const RESERVA_MOCK = {
  id: 10,
  codigo: 'LAB-2026-00010',
  laboratorio: {
    id: 3,
    nome: 'Laboratório de Anatomia',
  },
};

function renderModal(props = {}) {
  return render(
    <ToastProvider>
      <ModalFeedbackLab
        open={true}
        reserva={RESERVA_MOCK}
        onClose={jest.fn()}
        onFeedbackEnviado={jest.fn()}
        {...props}
      />
    </ToastProvider>,
  );
}

describe('ModalFeedbackLab', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('não renderiza nada se reserva for nula', () => {
    const { container } = render(
      <ToastProvider>
        <ModalFeedbackLab open={true} reserva={null} onClose={jest.fn()} />
      </ToastProvider>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renderiza os 5 chips de avaliação e o campo de comentário opcional', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Deixar feedback' })).toBeInTheDocument();
    expect(
      screen.getByText(/Como estava Laboratório de Anatomia durante a realização da sua aula\?/i),
    ).toBeInTheDocument();

    expect(screen.getByRole('radio', { name: 'Péssimo' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Ruim' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Neutro' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Bom' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Excelente' })).toBeInTheDocument();

    expect(
      screen.getByLabelText(/Comentário sobre o laboratório \(opcional\)/i),
    ).toBeInTheDocument();

    // Botão Finalizar deve estar desabilitado até selecionar uma nota
    const btnFinalizar = screen.getByRole('button', { name: 'Finalizar' });
    expect(btnFinalizar).toBeDisabled();
  });

  it('permite pular o feedback pelo botão "Pular"', () => {
    const onClose = jest.fn();
    renderModal({ onClose });

    const btnPular = screen.getByRole('button', { name: 'Pular' });
    fireEvent.click(btnPular);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('seleciona um chip de nota e envia o feedback com sucesso exibindo tela verde', async () => {
    const spyEnviar = jest
      .spyOn(reservaApi, 'enviarFeedback')
      .mockResolvedValue({ id: 1, sucesso: true });
    const onFeedbackEnviado = jest.fn();
    const onClose = jest.fn();

    renderModal({ onFeedbackEnviado, onClose });

    // Clica no chip "Excelente"
    const chipExcelente = screen.getByRole('radio', { name: 'Excelente' });
    fireEvent.click(chipExcelente);
    expect(chipExcelente).toHaveAttribute('aria-checked', 'true');

    // Preenche comentário
    const inputComentario = screen.getByLabelText(/Comentário sobre o laboratório \(opcional\)/i);
    fireEvent.change(inputComentario, {
      target: { value: 'Laboratório estava perfeitamente esterilizado e limpo.' },
    });

    const btnFinalizar = screen.getByRole('button', { name: 'Finalizar' });
    expect(btnFinalizar).toBeEnabled();

    fireEvent.click(btnFinalizar);

    await waitFor(() => {
      expect(spyEnviar).toHaveBeenCalledWith({
        reservaId: 10,
        reservaBlocoId: 10,
        nota: 5,
        comentario: 'Laboratório estava perfeitamente esterilizado e limpo.',
      });
      expect(onFeedbackEnviado).toHaveBeenCalledWith(10, {
        reservaId: 10,
        reservaBlocoId: 10,
        nota: 5,
        comentario: 'Laboratório estava perfeitamente esterilizado e limpo.',
      });
    });

    // Estado verde de sucesso
    expect(screen.getByRole('heading', { name: 'Obrigado pelo seu retorno!' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Concluir' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('trata erro 409 de feedback duplicado', async () => {
    const erro409 = new Error('Você já enviou feedback para esta aula.');
    erro409.status = 409;
    jest.spyOn(reservaApi, 'enviarFeedback').mockRejectedValue(erro409);

    renderModal();

    fireEvent.click(screen.getByRole('radio', { name: 'Bom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => {
      expect(screen.getByText('Você já enviou feedback para esta aula.')).toBeInTheDocument();
    });

    expect(screen.getByRole('dialog', { name: 'Deixar feedback' })).toBeInTheDocument();
  });

  it('trata erro na requisição de envio de feedback', async () => {
    jest
      .spyOn(reservaApi, 'enviarFeedback')
      .mockRejectedValue(new Error('Falha no servidor ao registrar'));

    renderModal();

    fireEvent.click(screen.getByRole('radio', { name: 'Bom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => {
      expect(screen.getByText('Falha no servidor ao registrar')).toBeInTheDocument();
    });

    // Permanece na tela para tentar de novo
    expect(screen.getByRole('dialog', { name: 'Deixar feedback' })).toBeInTheDocument();
  });
});
