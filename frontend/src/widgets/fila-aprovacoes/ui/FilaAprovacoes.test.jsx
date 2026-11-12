import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import {
  aprovarReserva,
  downloadPap,
  getReservasPendentes,
  rejeitarReserva,
} from '@/entities/reserva';
import { FilaAprovacoes } from './FilaAprovacoes.jsx';

jest.mock('@/entities/reserva', () => ({
  ...jest.requireActual('@/entities/reserva'),
  getReservasPendentes: jest.fn(),
  aprovarReserva: jest.fn(),
  rejeitarReserva: jest.fn(),
  downloadPap: jest.fn(),
}));

const MOCK_PENDENTES = [
  {
    id: 101,
    codigo: 'SAU-2026-00101',
    status: 'PENDENTE',
    docente_id: 2,
    docente_nome: 'Profa. Marina',
    disciplina: 'Anatomia Humana',
    curso: 'Enfermagem',
    periodo_turma: '2º B',
    qtd_alunos: 60,
    area_codigo: 'SAUDE',
    laboratorio: {
      id: 3,
      nome: 'Laboratório de Anatomia',
      area_codigo: 'SAUDE',
    },
    data: '2026-11-20',
    hora_inicio: '13:00',
    hora_fim: '14:40',
    horarios: [
      { grupo: 1, data: '2026-11-20', hora_inicio: '13:00', hora_fim: '13:50', qtd_alunos: 30 },
      { grupo: 2, data: '2026-11-20', hora_inicio: '13:55', hora_fim: '14:45', qtd_alunos: 30 },
    ],
    pap_codigo: 'PAP-00101',
    pap: { codigo: 'PAP-00101', nome_arquivo: 'guia_anatomia.pdf' },
    observacao: 'Trazer luvas e jaleco.',
  },
  {
    id: 102,
    codigo: 'TI-2026-00102',
    status: 'PENDENTE',
    docente_id: 3,
    docente_nome: 'Prof. Rafael',
    disciplina: 'Banco de Dados',
    curso: 'Ciência da Computação',
    periodo_turma: '4º A',
    qtd_alunos: 35,
    area_codigo: 'TI',
    laboratorio: {
      id: 1,
      nome: 'Informática LAB 01',
      area_codigo: 'TI',
    },
    data: '2026-11-21',
    hora_inicio: '18:30',
    hora_fim: '20:10',
    horarios: [
      { grupo: 1, data: '2026-11-21', hora_inicio: '18:30', hora_fim: '20:10', qtd_alunos: 35 },
    ],
    pap_codigo: null,
    pap: null,
    observacao: null,
  },
];

function renderFila() {
  const user = { id: 5, nome: 'Técnico Responsável', perfil: 'TECNICO' };
  saveSession({ token: makeToken({ id: user.id, perfil: user.perfil }), user });

  return render(
    <ToastProvider>
      <SessionProvider>
        <FilaAprovacoes />
      </SessionProvider>
    </ToastProvider>,
  );
}

describe('FilaAprovacoes', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.clearAllMocks();
    getReservasPendentes.mockResolvedValue([...MOCK_PENDENTES]);
    aprovarReserva.mockResolvedValue({ message: 'Aprovada com sucesso' });
    rejeitarReserva.mockResolvedValue({ message: 'Rejeitada com sucesso' });
    downloadPap.mockResolvedValue(true);
  });

  it('lista reservas pendentes com informações acadêmicas, docentes e grupos', async () => {
    renderFila();

    expect(screen.getByText('Carregando pedidos de reserva pendentes...')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();

    expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
    expect(screen.getByText('Prof. Rafael')).toBeInTheDocument();

    expect(screen.getByText('Anatomia Humana')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();

    expect(screen.getByText(/2 pedidos pendentes/i)).toBeInTheDocument();

    // Fracionamento de grupos no card de Saúde
    expect(screen.getByText(/Divisão de Grupos \(2 grupos\):/i)).toBeInTheDocument();
    expect(screen.getByText('Grupo 1:')).toBeInTheDocument();
    expect(screen.getByText('Grupo 2:')).toBeInTheDocument();

    // Observação do docente
    expect(screen.getByText(/“Trazer luvas e jaleco.”/i)).toBeInTheDocument();

    // PAP
    expect(screen.getByText('PAP-00101')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Baixar PAP da reserva SAU-2026-00101/i }),
    ).toBeInTheDocument();
  });

  it('filtra reservas por texto na barra de busca', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const inputBusca = screen.getByPlaceholderText(
      /Buscar por laboratório, docente, disciplina ou código.../i,
    );

    fireEvent.change(inputBusca, { target: { value: 'Rafael' } });

    expect(
      screen.queryByRole('heading', { name: 'Laboratório de Anatomia' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();

    fireEvent.change(inputBusca, { target: { value: 'nao-existe-xyz' } });
    expect(screen.getByText('Nenhum agendamento encontrado')).toBeInTheDocument();
  });

  it('permite filtrar por área através do SegmentedControl', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const btnTI = screen.getByRole('radio', { name: 'Tecnologia' });
    fireEvent.click(btnTI);

    await waitFor(() => {
      expect(getReservasPendentes).toHaveBeenCalledWith({ area: 'TI' });
    });
  });

  it('aprova uma reserva através do modal de decisão e a remove da lista', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const botoesAprovar = screen.getAllByRole('button', { name: 'Aprovar' });
    fireEvent.click(botoesAprovar[0]); // Abre modal para a primeira reserva (id 101)

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aprovar agendamento' })).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(
      /Informações adicionais para o docente \(opcional\)...+/i,
    );
    fireEvent.change(textarea, { target: { value: 'Laboratório devidamente preparado.' } });

    const btnConfirmar = screen.getByRole('button', { name: 'Confirmar Aprovação' });
    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(aprovarReserva).toHaveBeenCalledWith(101, 'Laboratório devidamente preparado.');
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Laboratório de Anatomia' }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
  });

  it('rejeição exige justificativa e bloqueia confirmação vazia', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Informática LAB 01' });

    const botoesRejeitar = screen.getAllByRole('button', { name: 'Rejeitar' });
    fireEvent.click(botoesRejeitar[1]); // Abre modal para a segunda reserva (id 102)

    expect(screen.getByRole('heading', { name: 'Rejeitar agendamento' })).toBeInTheDocument();

    const btnConfirmarRejeicao = screen.getByRole('button', { name: 'Confirmar Rejeição' });
    expect(btnConfirmarRejeicao).toBeDisabled();

    const textarea = screen.getByPlaceholderText(
      /Explique detalhadamente o motivo da recusa \(obrigatório\)...+/i,
    );
    fireEvent.change(textarea, { target: { value: 'Manutenção técnica de rede no horário.' } });

    expect(btnConfirmarRejeicao).not.toBeDisabled();

    fireEvent.click(btnConfirmarRejeicao);

    await waitFor(() => {
      expect(rejeitarReserva).toHaveBeenCalledWith(102, 'Manutenção técnica de rede no horário.');
    });

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Informática LAB 01' })).not.toBeInTheDocument();
    });
  });

  it('baixa PAP ao clicar no botão de download', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const btnDownload = screen.getByRole('button', {
      name: /Baixar PAP da reserva SAU-2026-00101/i,
    });
    fireEvent.click(btnDownload);

    await waitFor(() => {
      expect(downloadPap).toHaveBeenCalledWith(101, 'guia_anatomia.pdf');
    });
  });

  it('exibe EmptyState quando não há nenhuma reserva pendente', async () => {
    getReservasPendentes.mockResolvedValue([]);
    renderFila();

    expect(await screen.findByText('Nenhum pedido pendente')).toBeInTheDocument();
    expect(screen.getByText(/Todos os pedidos foram analisados/i)).toBeInTheDocument();
  });

  it('exibe ErrorState com botão de tentar novamente em caso de falha da API', async () => {
    getReservasPendentes.mockRejectedValueOnce(new Error('Falha de conexão com a API'));
    renderFila();

    expect(await screen.findByText('Falha de conexão com a API')).toBeInTheDocument();

    const btnTentar = screen.getByRole('button', { name: /Tentar de novo|Tentar novamente/i });
    getReservasPendentes.mockResolvedValue(MOCK_PENDENTES);
    fireEvent.click(btnTentar);

    expect(
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' }),
    ).toBeInTheDocument();
  });
});
