import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { ReservaDetalhesModal } from './ReservaDetalhesModal.jsx';

const RESERVA_MOCK = {
  id: 42,
  codigo: 'SAU-2026-00042',
  status: 'APROVADA',
  area_codigo: 'SAUDE',
  data: '2026-11-20',
  hora_inicio: '14:00',
  hora_fim: '17:00',
  disciplina: 'Farmacologia Clínica',
  curso: 'Farmácia',
  periodo_turma: '5º Semestre - Turma A',
  qtd_alunos: 30,
  observacao: 'Necessário preparar reagentes antecipadamente.',
  pap_codigo: 'PAP-SAU-001',
  pap: {
    nome_arquivo: 'pap-farmacologia.pdf',
    url: 'https://exemplo.com/pap.pdf',
  },
  laboratorio: {
    id: 1,
    nome: 'Laboratório de Farmacotécnica',
    localizacao: 'Bloco C, 2º Andar',
    area_codigo: 'SAUDE',
  },
  horarios: [
    { grupo: 1, hora_inicio: '14:00', hora_fim: '15:30', qtd_alunos: 15 },
    { grupo: 2, hora_inicio: '15:30', hora_fim: '17:00', qtd_alunos: 15 },
  ],
  justificativa: 'Equipamentos alinhados com o técnico.',
};

function renderModal(props = {}) {
  return render(
    <ToastProvider>
      <ReservaDetalhesModal
        open={true}
        reserva={RESERVA_MOCK}
        onClose={jest.fn()}
        onCancelada={jest.fn()}
        {...props}
      />
    </ToastProvider>,
  );
}

describe('ReservaDetalhesModal', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('não renderiza nada se reserva for nula', () => {
    const { container } = render(
      <ToastProvider>
        <ReservaDetalhesModal open={true} reserva={null} onClose={jest.fn()} />
      </ToastProvider>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('exibe todos os dados estruturados da reserva', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Reserva SAU-2026-00042' })).toBeInTheDocument();
    expect(screen.getByText('SAU-2026-00042')).toBeInTheDocument();
    expect(screen.getByText('Laboratório de Farmacotécnica')).toBeInTheDocument();
    expect(screen.getByText('Bloco C, 2º Andar')).toBeInTheDocument();
    expect(screen.getByText('Farmacologia Clínica')).toBeInTheDocument();
    expect(screen.getByText('Farmácia')).toBeInTheDocument();
    expect(screen.getByText('5º Semestre - Turma A')).toBeInTheDocument();
    expect(screen.getByText(/30 alunos matriculados/i)).toBeInTheDocument();
    expect(screen.getByText('PAP-SAU-001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Baixar arquivo PAP/i })).toBeInTheDocument();
    expect(screen.getByText(/Horários Fracionados por Grupo \(2 grupos\):/i)).toBeInTheDocument();
    expect(screen.getByText(/Grupo 1:/i)).toBeInTheDocument();
    expect(screen.getByText(/Grupo 2:/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Necessário preparar reagentes antecipadamente\./i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Equipamentos alinhados com o técnico\./i)).toBeInTheDocument();
  });

  it('permite copiar o código da reserva', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    renderModal();

    const copyBtn = screen.getByRole('button', { name: 'Copiar código do agendamento' });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('SAU-2026-00042');
      expect(screen.getByText('Copiado!')).toBeInTheDocument();
    });
  });

  it('faz download do arquivo PAP ao clicar no botão', async () => {
    const spyDownload = jest.spyOn(reservaApi, 'downloadPap').mockResolvedValue(true);

    renderModal();

    const btnDownload = screen.getByRole('button', { name: /Baixar arquivo PAP/i });
    fireEvent.click(btnDownload);

    await waitFor(() => {
      expect(spyDownload).toHaveBeenCalledWith(42, 'pap-farmacologia.pdf');
    });
  });

  it('exibe botão "Cancelar Reserva" para status APROVADA e confirma o cancelamento', async () => {
    const spyCancelar = jest.spyOn(reservaApi, 'cancelarReserva').mockResolvedValue({ id: 42 });
    const onCancelada = jest.fn();
    const onClose = jest.fn();

    renderModal({ onCancelada, onClose });

    const btnCancelar = screen.getByRole('button', { name: 'Cancelar Reserva' });
    expect(btnCancelar).toBeInTheDocument();

    fireEvent.click(btnCancelar);

    // Diálogo de confirmação aberto
    expect(screen.getByRole('dialog', { name: 'Cancelar agendamento?' })).toBeInTheDocument();
    expect(
      screen.getByText(/Tem certeza de que deseja cancelar esta reserva\?/i),
    ).toBeInTheDocument();

    const btnConfirmar = screen.getByRole('button', { name: 'Sim, cancelar reserva' });
    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(spyCancelar).toHaveBeenCalledWith(42);
      expect(onCancelada).toHaveBeenCalledWith(42);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('permite desistir do cancelamento pelo botão "Manter agendamento"', () => {
    const spyCancelar = jest.spyOn(reservaApi, 'cancelarReserva');
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar Reserva' }));
    expect(screen.getByRole('dialog', { name: 'Cancelar agendamento?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Manter agendamento' }));
    expect(screen.queryByRole('dialog', { name: 'Cancelar agendamento?' })).not.toBeInTheDocument();
    expect(spyCancelar).not.toHaveBeenCalled();
  });

  it('não exibe botão "Cancelar Reserva" para reservas já REJEITADAS ou CANCELADAS', () => {
    const { rerender } = renderModal({
      reserva: { ...RESERVA_MOCK, status: 'REJEITADA' },
    });
    expect(screen.queryByRole('button', { name: 'Cancelar Reserva' })).not.toBeInTheDocument();

    rerender(
      <ToastProvider>
        <ReservaDetalhesModal
          open={true}
          reserva={{ ...RESERVA_MOCK, status: 'CANCELADA' }}
          onClose={jest.fn()}
        />
      </ToastProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Cancelar Reserva' })).not.toBeInTheDocument();
  });

  it('exibe feedback pós-aula quando já registrado', () => {
    renderModal({
      reserva: {
        ...RESERVA_MOCK,
        feedback: { nota: 5, comentario: 'Laboratório limpo e organizado' },
      },
    });

    expect(screen.getByText(/Feedback pós-aula registrado:/i)).toBeInTheDocument();
    expect(screen.getByText(/Nota:/i)).toBeInTheDocument();
    expect(screen.getByText(/5 de 5 — "Laboratório limpo e organizado"/i)).toBeInTheDocument();
  });
});
