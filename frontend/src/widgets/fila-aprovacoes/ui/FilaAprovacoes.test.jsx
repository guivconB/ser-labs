import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import {
  aprovarReserva,
  cancelarReserva,
  downloadPap,
  getReservaPorCodigo,
  getReservas,
  rejeitarReserva,
} from '@/entities/reserva';
import { FilaAprovacoes } from './FilaAprovacoes.jsx';

jest.mock('@/entities/reserva', () => ({
  ...jest.requireActual('@/entities/reserva'),
  getReservas: jest.fn(),
  getReservaPorCodigo: jest.fn(),
  aprovarReserva: jest.fn(),
  rejeitarReserva: jest.fn(),
  cancelarReserva: jest.fn(),
  downloadPap: jest.fn(),
}));

const MOCK_RESERVAS = [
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

function renderFila(perfil = 'TECNICO') {
  const user = { id: 5, nome: 'Técnico Responsável', perfil };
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
    getReservas.mockResolvedValue([...MOCK_RESERVAS]);
    aprovarReserva.mockResolvedValue({ message: 'Aprovada com sucesso' });
    rejeitarReserva.mockResolvedValue({ message: 'Rejeitada com sucesso' });
    cancelarReserva.mockResolvedValue({ message: 'Reserva cancelada com sucesso' });
    downloadPap.mockResolvedValue(true);
  });

  it('lista pedidos pendentes com código, solicitante, disciplinas e horários dos grupos', async () => {
    renderFila();

    expect(screen.getByText('Carregando pedidos de reserva...')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();

    expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
    expect(screen.getByText('Prof. Rafael')).toBeInTheDocument();

    expect(screen.getByText('Anatomia Humana')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();

    expect(screen.getByText(/2 solicitações/i)).toBeInTheDocument();
    expect(screen.getByText(/Fila de Aprovação \(2\)/i)).toBeInTheDocument();

    // Divisão de grupos
    expect(screen.getByText(/Divisão de Grupos \(2 grupos\):/i)).toBeInTheDocument();
    expect(screen.getByText('Grupo 1:')).toBeInTheDocument();
    expect(screen.getByText('Grupo 2:')).toBeInTheDocument();

    // PAP
    expect(screen.getByText('PAP-00101')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Baixar PAP da reserva SAU-2026-00101/i }),
    ).toBeInTheDocument();
  });

  it('permite filtrar por status através do SegmentedControl', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const btnAprovadas = screen.getByRole('radio', { name: 'Aprovadas' });
    fireEvent.click(btnAprovadas);

    await waitFor(() => {
      expect(getReservas).toHaveBeenCalledWith({ status: 'APROVADA' });
    });
  });

  it('permite filtrar por área quando usuário for da Coordenação', async () => {
    renderFila('COORDENACAO');

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const btnTI = screen.getByRole('radio', { name: 'Tecnologia' });
    fireEvent.click(btnTI);

    await waitFor(() => {
      expect(getReservas).toHaveBeenCalledWith({ status: 'PENDENTE', area: 'TI' });
    });
  });

  it('aprova uma reserva através do modal de decisão com justificativa opcional', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const botoesAprovar = screen.getAllByRole('button', { name: 'Aprovar' });
    fireEvent.click(botoesAprovar[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aprovar agendamento' })).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(
      /Informações adicionais para o docente \(opcional\)...+/i,
    );
    fireEvent.change(textarea, { target: { value: 'Laboratório preparado.' } });

    const btnConfirmar = screen.getByRole('button', { name: 'Confirmar Aprovação' });
    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(aprovarReserva).toHaveBeenCalledWith(101, 'Laboratório preparado.');
    });
  });

  it('trata erro 409 de conflito exibindo o erro dentro do modal e mantendo o pedido pendente', async () => {
    const error409 = new Error(
      'Conflito de horário com outra reserva já aprovada no mesmo laboratório.',
    );
    error409.status = 409;
    aprovarReserva.mockRejectedValueOnce(error409);

    renderFila();

    await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

    const botoesAprovar = screen.getAllByRole('button', { name: 'Aprovar' });
    fireEvent.click(botoesAprovar[0]);

    const btnConfirmar = screen.getByRole('button', { name: 'Confirmar Aprovação' });
    fireEvent.click(btnConfirmar);

    expect(
      await screen.findByText(
        'Conflito de horário com outra reserva já aprovada no mesmo laboratório.',
      ),
    ).toBeInTheDocument();
    // Modal continua aberto
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('rejeição exige justificativa e bloqueia confirmação vazia', async () => {
    renderFila();

    await screen.findByRole('heading', { name: 'Informática LAB 01' });

    const botoesRejeitar = screen.getAllByRole('button', { name: 'Rejeitar' });
    fireEvent.click(botoesRejeitar[1]);

    expect(screen.getByRole('heading', { name: 'Rejeitar agendamento' })).toBeInTheDocument();

    const btnConfirmarRejeicao = screen.getByRole('button', { name: 'Confirmar Rejeição' });
    expect(btnConfirmarRejeicao).toBeDisabled();

    const textarea = screen.getByPlaceholderText(
      /Explique detalhadamente o motivo da recusa \(obrigatório\)...+/i,
    );
    fireEvent.change(textarea, { target: { value: 'Manutenção de rede.' } });

    expect(btnConfirmarRejeicao).not.toBeDisabled();
    fireEvent.click(btnConfirmarRejeicao);

    await waitFor(() => {
      expect(rejeitarReserva).toHaveBeenCalledWith(102, 'Manutenção de rede.');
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

  it('exibe EmptyState quando não há nenhuma reserva encontrada', async () => {
    getReservas.mockResolvedValue([]);
    renderFila();

    expect(await screen.findByText('Nenhum pedido encontrado')).toBeInTheDocument();
  });

  it('exibe ErrorState com botão de tentar novamente em caso de falha da API', async () => {
    getReservas.mockRejectedValueOnce(new Error('Falha de conexão com a API'));
    renderFila();

    expect(await screen.findByText('Falha de conexão com a API')).toBeInTheDocument();

    const btnTentar = screen.getByRole('button', { name: /Tentar de novo/i });
    getReservas.mockResolvedValue(MOCK_RESERVAS);
    fireEvent.click(btnTentar);

    expect(
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' }),
    ).toBeInTheDocument();
  });

  describe('filtro por laboratório', () => {
    it('lista os laboratórios das reservas e mostra só os do escolhido', async () => {
      renderFila();
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

      fireEvent.change(screen.getByLabelText('Filtrar por laboratório'), {
        target: { value: '1' },
      });

      expect(screen.getByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Laboratório de Anatomia' }),
      ).not.toBeInTheDocument();
      expect(screen.getByText(/1 solicitação/i)).toBeInTheDocument();
    });

    it('não mostra o filtro quando há um laboratório só', async () => {
      getReservas.mockResolvedValue([MOCK_RESERVAS[0]]);
      renderFila();
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

      expect(screen.queryByLabelText('Filtrar por laboratório')).not.toBeInTheDocument();
    });

    it('volta para todos os laboratórios ao trocar o status', async () => {
      renderFila();
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });
      fireEvent.change(screen.getByLabelText('Filtrar por laboratório'), {
        target: { value: '1' },
      });

      fireEvent.click(screen.getByRole('radio', { name: 'Aprovadas' }));

      expect(
        await screen.findByRole('heading', { name: 'Laboratório de Anatomia' }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Filtrar por laboratório')).toHaveValue('TODOS');
    });
  });

  describe('cancelamento de reserva aprovada', () => {
    const APROVADA = { ...MOCK_RESERVAS[1], id: 103, status: 'APROVADA' };

    it('só reservas aprovadas têm o botão de cancelar', async () => {
      getReservas.mockResolvedValue([MOCK_RESERVAS[0], APROVADA]);
      renderFila();
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

      expect(screen.getAllByRole('button', { name: 'Cancelar reserva' })).toHaveLength(1);
    });

    it('confirma antes de cancelar e chama a API com o id da reserva', async () => {
      getReservas.mockResolvedValue([APROVADA]);
      renderFila();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
      expect(cancelarReserva).not.toHaveBeenCalled();

      const dialogo = screen.getByRole('dialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar reserva' }));

      await waitFor(() => expect(cancelarReserva).toHaveBeenCalledWith(103));
      await waitFor(() => expect(getReservas).toHaveBeenCalledTimes(2));
    });

    it('manter a reserva fecha o aviso sem chamar a API', async () => {
      getReservas.mockResolvedValue([APROVADA]);
      renderFila();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
      fireEvent.click(screen.getByRole('button', { name: 'Manter reserva' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(cancelarReserva).not.toHaveBeenCalled();
    });

    it('mostra a mensagem do backend quando o cancelamento falha (409)', async () => {
      const erro = new Error('A reserva não pode ser cancelada porque está REJEITADA');
      erro.status = 409;
      cancelarReserva.mockRejectedValueOnce(erro);
      getReservas.mockResolvedValue([APROVADA]);
      renderFila();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar reserva' }),
      );

      expect(
        await screen.findByText('A reserva não pode ser cancelada porque está REJEITADA'),
      ).toBeInTheDocument();
      // A lista é recarregada para refletir o status real
      await waitFor(() => expect(getReservas).toHaveBeenCalledTimes(2));
    });
  });

  describe('Busca por código no backend', () => {
    it('permite buscar reserva por código em todos os status quando não aparece no filtro atual', async () => {
      const reservaAprovada = {
        ...MOCK_RESERVAS[0],
        id: 205,
        codigo: 'SAU-2026-00205',
        status: 'APROVADA',
        disciplina: 'Histologia',
      };
      getReservaPorCodigo.mockResolvedValueOnce(reservaAprovada);
      renderFila('COORDENACAO');
      await screen.findByRole('heading', { name: 'Laboratório de Anatomia' });

      const inputBusca = screen.getByLabelText('Buscar agendamentos na fila');
      fireEvent.change(inputBusca, { target: { value: 'SAU-2026-00205' } });

      const btnBuscarCodigo = await screen.findByRole('button', {
        name: /Buscar código em todos os status/i,
      });
      fireEvent.click(btnBuscarCodigo);

      expect(getReservaPorCodigo).toHaveBeenCalledWith('SAU-2026-00205');
      expect(await screen.findByText('Histologia')).toBeInTheDocument();
    });
  });
});
