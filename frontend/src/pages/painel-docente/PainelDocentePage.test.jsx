import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import { SessionProvider } from '@/entities/user';
import { PASSOS } from '@/features/agendar-lab';
import { saveSession } from '@/shared/lib';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { PainelDocentePage } from './PainelDocentePage.jsx';

const SO_DATA = [
  'nextTick',
  'setImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'performance',
  'hrtime',
];

jest.mock('@/entities/troca', () => ({
  ...jest.requireActual('@/entities/troca/model/labels.js'),
  getTrocas: jest.fn().mockResolvedValue([]),
  responderTroca: jest.fn(),
}));

const DOCENTE = { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' };

const RESERVAS_PROXIMAS_DEFAULT = [
  {
    id: 101,
    bloco_id: 101,
    codigo: 'FFB172730402',
    status: 'APROVADA',
    situacao_aula: 'NAO_INICIADA',
    laboratorio: { id: 6, nome: 'Farmacotécnica', area_codigo: 'SAUDE' },
    data: '2026-11-10',
    hora_inicio: '14:30',
    hora_fim: '15:20',
    disciplina: 'Banco de Dados',
    periodo_turma: '6º A',
  },
];

const RESERVAS_HISTORICO_DEFAULT = [
  {
    id: 99,
    bloco_id: 99,
    codigo: 'ANA172730387',
    status: 'REJEITADA',
    laboratorio: { id: 1, nome: 'Anatomia 1', area_codigo: 'SAUDE' },
    data: '2026-10-01',
    hora_inicio: '08:00',
    hora_fim: '09:40',
    disciplina: 'Anatomia Humana',
    periodo_turma: '1º A',
  },
  {
    id: 98,
    bloco_id: 98,
    codigo: 'FFB172730390',
    status: 'APROVADA',
    laboratorio: { id: 2, nome: 'Farmacotécnica 2', area_codigo: 'SAUDE' },
    data: '2026-09-15',
    hora_inicio: '10:00',
    hora_fim: '11:40',
    disciplina: 'Farmacologia',
    periodo_turma: '2º B',
  },
];

function renderPainelDocente(locationState) {
  saveSession({ token: makeToken({ id: DOCENTE.id, perfil: DOCENTE.perfil }), user: DOCENTE });
  return render(
    <ToastProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[{ pathname: '/painel/docente', state: locationState }]}>
          <PainelDocentePage />
        </MemoryRouter>
      </SessionProvider>
    </ToastProvider>,
  );
}

describe('PainelDocentePage (Bloco C3, C4, C5 e W1/W8)', () => {
  const originalPasso0Componente = PASSOS[0].Componente;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 10, 10, 0, 0), doNotFake: SO_DATA });
    window.localStorage.clear();
    PASSOS[0].Componente = originalPasso0Componente;
    jest.restoreAllMocks();

    jest.spyOn(reservaApi, 'getMinhasReservas').mockResolvedValue([...RESERVAS_PROXIMAS_DEFAULT]);
    jest.spyOn(reservaApi, 'getHistorico').mockResolvedValue([...RESERVAS_HISTORICO_DEFAULT]);
    jest
      .spyOn(reservaApi, 'iniciarAula')
      .mockResolvedValue({ bloco_id: 101, situacao_aula: 'EM_ANDAMENTO' });
    jest
      .spyOn(reservaApi, 'finalizarAula')
      .mockResolvedValue({ bloco_id: 101, situacao_aula: 'FINALIZADA' });
    jest
      .spyOn(reservaApi, 'enviarFeedback')
      .mockResolvedValue({ id: 1, reserva_bloco_id: 101, nota: 5 });
    jest
      .spyOn(reservaApi, 'cancelarReserva')
      .mockResolvedValue({ message: 'Reserva cancelada com sucesso' });
  });

  afterEach(() => {
    jest.useRealTimers();
    PASSOS[0].Componente = originalPasso0Componente;
  });

  it('carrega e exibe a aba inicial Meus Laboratórios (+ Agendar Lab e carrossel)', async () => {
    renderPainelDocente();

    expect(screen.getByRole('status', { name: /Carregando agendamentos/i })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Histórico' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ Agendar Lab/i })).toBeInTheDocument();
    expect(screen.getByText('FFB172730402')).toBeInTheDocument();
  });

  it('clicar na aba "Histórico" esconde o heading "Meus Laboratórios", e vice-versa', async () => {
    renderPainelDocente();

    expect(await screen.findByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Histórico' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
    expect(screen.getByRole('heading', { name: 'Histórico' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Meus Laboratórios' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Meus Laboratórios' }));
    expect(screen.getByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Histórico' })).not.toBeInTheDocument();
  });

  it('abre na aba pedida em location.state (vindo da página Minha conta)', async () => {
    renderPainelDocente({ tab: 'historico' });

    expect(await screen.findByRole('heading', { name: 'Histórico' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Histórico' })).toHaveAttribute('aria-selected', 'true');
  });

  it('ignora uma aba pedida que o perfil não tem', async () => {
    renderPainelDocente({ tab: 'usuarios' });

    expect(await screen.findByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
  });

  it('abre o modal real de "+ Agendar Lab" com Stepper e fecha pelo botão Cancelar', async () => {
    renderPainelDocente();

    const btnAgendar = await screen.findByRole('button', { name: /\+ Agendar Lab/i });
    fireEvent.click(btnAgendar);

    expect(screen.getByRole('dialog', { name: /Agendar laboratório/i })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Progresso do agendamento' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog', { name: /Agendar laboratório/i })).not.toBeInTheDocument();
  });

  it('abrir o modal "+ Agendar Lab", apertar Escape, modal some (e fecha no backdrop quando vazio)', async () => {
    renderPainelDocente();

    const btnAgendar = await screen.findByRole('button', { name: /\+ Agendar Lab/i });
    fireEvent.click(btnAgendar);

    const dialog = screen.getByRole('dialog', { name: /Agendar laboratório/i });
    expect(dialog).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Agendar laboratório/i })).not.toBeInTheDocument();

    // Reabre e testa clique no backdrop
    fireEvent.click(screen.getByRole('button', { name: /\+ Agendar Lab/i }));
    const backdrop = document.querySelector('.ui-modal__backdrop');
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog', { name: /Agendar laboratório/i })).not.toBeInTheDocument();
  });

  it('conclusão do pedido no wizard recarrega a lista e exibe a nova reserva no carrossel', async () => {
    const dataFutura = isoDateFromToday(6);
    PASSOS[0].Componente = function PreencherRascunhoTeste({ dispatch }) {
      useEffect(() => {
        dispatch({
          type: 'DEFINIR_TURMA',
          turma: {
            id: 2,
            curso: 'Enfermagem',
            disciplina: 'Semiologia e Semiotécnica',
            periodo: '3º',
            codigo: 'ENF030TNA',
            qtd_alunos: 35,
            turno: 'TARDE',
          },
        });
        dispatch({
          type: 'DEFINIR_LABORATORIO',
          laboratorio: {
            id: 4,
            area_id: 1,
            area_codigo: 'SAUDE',
            nome: 'Enfermagem 1',
            localizacao: 'Sala 501',
            capacidade: 35,
          },
        });
        dispatch({
          type: 'DEFINIR_PAP',
          pap: new File(['pdf'], 'pap.pdf', { type: 'application/pdf' }),
        });
        dispatch({ type: 'DEFINIR_DATA', data: dataFutura });
        dispatch({
          type: 'DEFINIR_GRUPOS',
          grupos: [
            {
              grupo: 1,
              qtd_alunos: 35,
              turno: 'TARDE',
              hora_inicio: '14:00',
              hora_fim: '15:40',
              manual: false,
            },
          ],
        });
      }, [dispatch]);
      return <div>Turma selecionada para teste</div>;
    };

    const spyMinhasReservas = jest.spyOn(reservaApi, 'getMinhasReservas');
    spyMinhasReservas.mockResolvedValueOnce([...RESERVAS_PROXIMAS_DEFAULT]).mockResolvedValueOnce([
      ...RESERVAS_PROXIMAS_DEFAULT,
      {
        id: 42,
        bloco_id: 42,
        codigo: 'SAU-2026-00042',
        status: 'PENDENTE',
        situacao_aula: 'NAO_INICIADA',
        laboratorio: { id: 4, nome: 'Enfermagem 1', area_codigo: 'SAUDE' },
        data: dataFutura,
        hora_inicio: '14:00',
        hora_fim: '15:40',
        disciplina: 'Semiologia',
        periodo_turma: '3º',
      },
    ]);

    jest.spyOn(reservaApi, 'criarReserva').mockResolvedValueOnce({
      id: 42,
      codigo: 'SAU-2026-00042',
      status: 'PENDENTE',
    });

    renderPainelDocente();

    const btnAgendar = await screen.findByRole('button', { name: /\+ Agendar Lab/i });
    expect(spyMinhasReservas).toHaveBeenCalledTimes(1);

    fireEvent.click(btnAgendar);

    // Avança pelos 3 primeiros passos até Revisão
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    // Envia o pedido no Passo 4 (Revisão)
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(
      await screen.findByRole('heading', { name: 'Pedido enviado!', level: 3 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver meus laboratórios' }));

    await waitFor(() => {
      expect(spyMinhasReservas).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('SAU-2026-00042')).toBeInTheDocument();
  });

  it('filtra o histórico pela busca por texto e permite limpar a busca ou ver detalhes com status rotulado', async () => {
    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
    expect(await screen.findByRole('heading', { name: 'Histórico' })).toBeInTheDocument();

    const inputBusca = screen.getByLabelText('Buscar no histórico');
    fireEvent.change(inputBusca, { target: { value: 'ANA172730387' } });

    expect(screen.getByText('ANA172730387')).toBeInTheDocument();
    expect(screen.queryByText('FFB172730390')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver Detalhes' }));
    expect(screen.getByRole('dialog', { name: /Detalhes do Histórico/i })).toBeInTheDocument();
    expect(screen.getAllByText('Rejeitada').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    fireEvent.change(inputBusca, { target: { value: 'termo-inexistente-xyz' } });
    expect(screen.getByText(/Nenhum agendamento encontrado no histórico/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByText('FFB172730390')).toBeInTheDocument();
  });

  it('exibe estado de erro e permite tentar de novo (C5)', async () => {
    const spy = jest
      .spyOn(reservaApi, 'getMinhasReservas')
      .mockRejectedValueOnce(new Error('Falha temporária na rede'));

    renderPainelDocente();

    expect(await screen.findByRole('alert')).toHaveTextContent('Falha temporária na rede');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('o botão Detalhes de um card abre o modal daquela reserva, e Escape fecha', async () => {
    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Detalhes' })[0]);
    const modal = screen.getByRole('dialog', { name: /^Reserva / });
    expect(modal).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: /Detalhes do Histórico/i }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fluxo completo de Começar aula ➡️ Finalizar aula ➡️ Enviar Feedback (K1, K3)', async () => {
    const spyIniciar = jest.spyOn(reservaApi, 'iniciarAula');
    const spyFinalizar = jest.spyOn(reservaApi, 'finalizarAula');
    const spyFeedback = jest.spyOn(reservaApi, 'enviarFeedback');

    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    // Card de hoje (FFB172730402) tem botão "Começar aula"
    const btnComecar = screen.getAllByRole('button', { name: 'Começar aula' })[0];
    expect(btnComecar).toBeInTheDocument();

    fireEvent.click(btnComecar);

    await waitFor(() => {
      expect(spyIniciar).toHaveBeenCalledWith(101);
      expect(screen.getByText('Em andamento')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Finalizar aula' })).toBeInTheDocument();
    });

    // Clica em "Finalizar aula"
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar aula' }));

    await waitFor(() => {
      expect(spyFinalizar).toHaveBeenCalledWith(101);
      // Abre o modal de feedback
      expect(screen.getByRole('dialog', { name: 'Deixar feedback' })).toBeInTheDocument();
    });

    // Seleciona a avaliação "Excelente" e finaliza o feedback
    fireEvent.click(screen.getByRole('radio', { name: 'Excelente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => {
      expect(spyFeedback).toHaveBeenCalledWith({
        reservaId: 101,
        reservaBlocoId: 101,
        nota: 5,
        comentario: null,
      });
      expect(
        screen.getByRole('heading', { name: 'Obrigado pelo seu retorno!' }),
      ).toBeInTheDocument();
    });

    // Conclui e fecha o modal
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(screen.queryByRole('dialog', { name: /Feedback/i })).not.toBeInTheDocument();
  });

  it('cancela uma reserva através do modal de detalhes', async () => {
    const spyCancelar = jest.spyOn(reservaApi, 'cancelarReserva');

    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    // Abre detalhes da reserva
    fireEvent.click(screen.getAllByRole('button', { name: 'Detalhes' })[0]);
    expect(screen.getByRole('dialog', { name: /^Reserva / })).toBeInTheDocument();

    // Clica no botão Cancelar Reserva
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar Reserva' }));

    // Confirma cancelamento
    expect(screen.getByRole('dialog', { name: 'Cancelar agendamento?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sim, cancelar reserva' }));

    await waitFor(() => {
      expect(spyCancelar).toHaveBeenCalledWith(101);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('exibe erro ao tentar iniciar aula duplicada (409) e recarrega lista', async () => {
    const erro409 = new Error('Esta aula já foi iniciada.');
    erro409.status = 409;
    jest.spyOn(reservaApi, 'iniciarAula').mockRejectedValue(erro409);
    const spyGetMinhas = jest.spyOn(reservaApi, 'getMinhasReservas');

    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    const btnComecar = screen.getAllByRole('button', { name: 'Começar aula' })[0];
    fireEvent.click(btnComecar);

    await waitFor(() => {
      expect(screen.getByText('Esta aula já foi iniciada.')).toBeInTheDocument();
      expect(spyGetMinhas).toHaveBeenCalled();
    });
  });

  it('exibe erro ao tentar finalizar aula já encerrada (409) e recarrega lista', async () => {
    const erro409 = new Error('Esta aula já foi finalizada.');
    erro409.status = 409;
    jest.spyOn(reservaApi, 'finalizarAula').mockRejectedValue(erro409);
    const spyGetMinhas = jest.spyOn(reservaApi, 'getMinhasReservas');

    jest.spyOn(reservaApi, 'getMinhasReservas').mockResolvedValue([
      {
        id: 101,
        bloco_id: 101,
        codigo: 'FFB172730402',
        status: 'APROVADA',
        situacao_aula: 'EM_ANDAMENTO',
        laboratorio: { id: 6, nome: 'Farmacotécnica', area_codigo: 'SAUDE' },
        data: '2026-11-10',
        hora_inicio: '14:30',
        hora_fim: '15:20',
        disciplina: 'Banco de Dados',
        periodo_turma: '6º A',
      },
    ]);

    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });

    const btnFinalizar = screen.getByRole('button', { name: 'Finalizar aula' });
    fireEvent.click(btnFinalizar);

    await waitFor(() => {
      expect(screen.getByText('Esta aula já foi finalizada.')).toBeInTheDocument();
      expect(spyGetMinhas).toHaveBeenCalled();
    });
  });

  it('recarrega agendamentos ao receber o evento serlabs:troca-aceita', async () => {
    const spyGetMinhas = jest.spyOn(reservaApi, 'getMinhasReservas');
    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Meus Laboratórios' });
    const chamadasIniciais = spyGetMinhas.mock.calls.length;

    act(() => {
      window.dispatchEvent(new CustomEvent('serlabs:troca-aceita'));
    });

    await waitFor(() => {
      expect(spyGetMinhas.mock.calls.length).toBeGreaterThan(chamadasIniciais);
    });
  });
});
