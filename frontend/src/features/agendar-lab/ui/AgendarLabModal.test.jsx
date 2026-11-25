import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import { SessionProvider } from '@/entities/user';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { RASCUNHO_INICIAL } from '../model/rascunho.js';
import { AgendarLabModal } from './AgendarLabModal.jsx';
import { PASSOS } from './passos.js';

const AREA_SAUDE = {
  id: 1,
  codigo: 'SAUDE',
  nome: 'Saúde',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
};

const TURMA_EXEMPLO = {
  id: 2,
  curso: 'Enfermagem',
  disciplina: 'Semiologia e Semiotécnica',
  periodo: '3º',
  codigo: 'ENF030TNA',
  qtd_alunos: 35,
  turno: 'TARDE',
};

const TURMA_FRACIONADA = {
  id: 5,
  curso: 'Biomedicina',
  disciplina: 'Anatomia Humana',
  periodo: '2º',
  codigo: 'BIO020MNA',
  qtd_alunos: 70,
  turno: 'MANHA',
};

const LAB_SAUDE = {
  id: 4,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Enfermagem 1',
  localizacao: 'Sala 501 · 5º andar',
  capacidade: 35,
};

function criarRascunhoValido(overrides = {}) {
  const dataValida = isoDateFromToday(6);
  const arquivoPap = new File(['conteudo-pdf'], 'plano-aula.pdf', {
    type: 'application/pdf',
  });

  return {
    ...RASCUNHO_INICIAL,
    turma: TURMA_EXEMPLO,
    laboratorio: LAB_SAUDE,
    area: AREA_SAUDE,
    pap: arquivoPap,
    pap_codigo: 'PAP-2026-01',
    data: dataValida,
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
    observacao: 'Separar bancada central.',
    ...overrides,
  };
}

function renderModal(props = {}) {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    onCriada: jest.fn(),
    ...props,
  };

  return {
    ...render(
      <ToastProvider>
        <SessionProvider>
          <AgendarLabModal {...defaultProps} />
        </SessionProvider>
      </ToastProvider>,
    ),
    onClose: defaultProps.onClose,
    onCriada: defaultProps.onCriada,
  };
}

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

describe('AgendarLabModal (W1, W8)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 10, 10, 0, 0), doNotFake: SO_DATA });
    jest.restoreAllMocks();
    URL.createObjectURL = jest.fn(() => 'blob:http://localhost/pap-preview-123');
    URL.revokeObjectURL = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('navega entre os 4 passos com Próximo e Voltar e foca o título a cada passo', () => {
    renderModal({ rascunhoInicial: criarRascunhoValido() });

    const dialog = screen.getByRole('dialog', { name: 'Agendar laboratório' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Progresso do agendamento' })).toBeInTheDocument();

    // Passo 1: Turma
    const hTurma = screen.getByRole('heading', { name: 'Turma', level: 3 });
    expect(hTurma).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument();

    // Avança para Passo 2: Laboratório
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    const hLab = screen.getByRole('heading', { name: 'Laboratório', level: 3 });
    expect(hLab).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();

    // Avança para Passo 3: Data e hora
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    const hData = screen.getByRole('heading', { name: 'Data e hora', level: 3 });
    expect(hData).toHaveFocus();

    // Avança para Passo 4: Revisão
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    const hRevisao = screen.getByRole('heading', { name: 'Revisão', level: 3 });
    expect(hRevisao).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Enviar pedido' })).toBeInTheDocument();

    // Volta para Passo 3
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByRole('heading', { name: 'Data e hora', level: 3 })).toHaveFocus();
  });

  it('bloqueia o avanço se validar() do passo atual retornar erro e exibe a mensagem', () => {
    const passosCustom = PASSOS.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            validar: () => ({ turma: 'Selecione uma turma antes de avançar' }),
          }
        : p,
    );

    renderModal({ passos: passosCustom });

    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Selecione uma turma antes de avançar');
    expect(screen.getByRole('heading', { name: 'Turma', level: 3 })).toBeInTheDocument();
  });

  it('fecha direto sem confirmação quando o rascunho está vazio', () => {
    const { onClose } = renderModal({ rascunhoInicial: RASCUNHO_INICIAL });

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog', { name: 'Descartar o pedido?' })).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('abre o ConfirmDialog ao tentar fechar com dados preenchidos (Cancelar, × ou Escape)', () => {
    const { onClose } = renderModal({ rascunhoInicial: criarRascunhoValido() });

    // Tenta fechar pelo botão Cancelar
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    const confirmDialog = screen.getByRole('dialog', { name: 'Descartar o pedido?' });
    expect(confirmDialog).toBeInTheDocument();
    expect(
      within(confirmDialog).getByText('As informações preenchidas até agora serão perdidas.'),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Clica em "Continuar editando"
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Continuar editando' }));
    expect(screen.queryByRole('dialog', { name: 'Descartar o pedido?' })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Tenta fechar pela tecla Escape e confirma em "Descartar"
    fireEvent.keyDown(window, { key: 'Escape' });
    const confirmDialog2 = screen.getByRole('dialog', { name: 'Descartar o pedido?' });
    fireEvent.click(within(confirmDialog2).getByRole('button', { name: 'Descartar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renderiza o PassoRevisao com cartões, PAP (botão Ver e revokeObjectURL no unmount), grupos, blocos e botões Editar', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
    const rascunhoFracionado = criarRascunhoValido({
      turma: TURMA_FRACIONADA,
      grupos: [
        {
          grupo: 1,
          qtd_alunos: 35,
          turno: 'MANHA',
          hora_inicio: '07:30',
          hora_fim: '09:10',
          manual: false,
        },
        {
          grupo: 2,
          qtd_alunos: 35,
          turno: 'MANHA',
          hora_inicio: '09:15',
          hora_fim: '10:55',
          manual: false,
        },
      ],
    });

    const { unmount } = renderModal({
      rascunhoInicial: rascunhoFracionado,
      passoInicial: 3,
    });

    expect(screen.getByText('Sua turma foi dividida em 2 grupos.')).toBeInTheDocument();
    expect(
      screen.getByText('O pedido fica Pendente até que um técnico aprove.'),
    ).toBeInTheDocument();

    // Cartão Turma
    expect(screen.getByText('Biomedicina')).toBeInTheDocument();
    expect(screen.getByText('Anatomia Humana')).toBeInTheDocument();
    expect(screen.getByText(/BIO020MNA/)).toBeInTheDocument();
    expect(screen.getByText('70 alunos')).toBeInTheDocument();

    // Cartão Laboratório e PAP
    expect(screen.getByText('Enfermagem 1')).toBeInTheDocument();
    expect(screen.getByText('Comporta até 35 pessoas')).toBeInTheDocument();
    expect(screen.getByText('plano-aula.pdf')).toBeInTheDocument();
    expect(screen.getByText('PAP-2026-01')).toBeInTheDocument();

    // Botão Ver abre nova aba via URL.createObjectURL
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
    expect(openSpy).toHaveBeenCalledWith(
      'blob:http://localhost/pap-preview-123',
      '_blank',
      'noopener,noreferrer',
    );

    // Cartão Data e Horário
    expect(screen.getByText('Grupo 1 · 35 alunos · 07:30–09:10')).toBeInTheDocument();
    expect(screen.getByText('Grupo 2 · 35 alunos · 09:15–10:55')).toBeInTheDocument();
    expect(screen.getByText('Total: 4 blocos de 50 min')).toBeInTheDocument();

    // Botão Editar do cartão de Laboratório volta direto para o passo 2 sem perder o rascunho
    const botoesEditar = screen.getAllByRole('button', { name: 'Editar' });
    fireEvent.click(botoesEditar[1]);
    expect(screen.getByRole('heading', { name: 'Laboratório', level: 3 })).toHaveFocus();

    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/pap-preview-123');
  });

  it('fluxo feliz: envia o pedido com sucesso, exibe PedidoEnviado, permite "Agendar outro" ou "Ver meus laboratórios"', async () => {
    jest.spyOn(reservaApi, 'criarReserva').mockResolvedValueOnce({
      id: 42,
      codigo: 'SAU-2026-00042',
      status: 'PENDENTE',
    });

    const { onClose, onCriada } = renderModal({
      rascunhoInicial: criarRascunhoValido(),
      passoInicial: 3,
    });

    // Atualiza observação no TextArea
    const campoObs = screen.getByLabelText('Observação');
    fireEvent.change(campoObs, { target: { value: 'Trazer jalecos extras.' } });
    expect(screen.getByText('22/500')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    // Exibe tela PedidoEnviado
    expect(
      await screen.findByRole('heading', { name: 'Pedido enviado!', level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByText('SAU-2026-00042')).toBeInTheDocument();
    expect(screen.getByText('Pendente')).toBeInTheDocument();

    // Clicar em "Ver meus laboratórios" dispara onCriada e onClose
    fireEvent.click(screen.getByRole('button', { name: 'Ver meus laboratórios' }));
    expect(onCriada).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('botão "Agendar outro" na tela de sucesso reinicia o rascunho e volta ao passo 1', async () => {
    jest.spyOn(reservaApi, 'criarReserva').mockResolvedValueOnce({
      id: 42,
      codigo: 'SAU-2026-00042',
      status: 'PENDENTE',
    });

    renderModal({
      rascunhoInicial: criarRascunhoValido(),
      passoInicial: 3,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(
      await screen.findByRole('heading', { name: 'Pedido enviado!', level: 3 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Agendar outro' }));

    const hTurma = screen.getByRole('heading', { name: 'Turma', level: 3 });
    expect(hTurma).toBeInTheDocument();
    expect(hTurma).toHaveFocus();
  });

  it('em caso de erro 409 (conflito de horário) no envio, exibe alerta e permite ir direto para o passo de data', async () => {
    const erro409 = new Error('O horário selecionado conflita com outra reserva.');
    erro409.status = 409;
    jest.spyOn(reservaApi, 'criarReserva').mockRejectedValueOnce(erro409);

    renderModal({
      rascunhoInicial: criarRascunhoValido(),
      passoInicial: 3,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/O horário selecionado conflita com outra reserva\./i).length,
      ).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Alterar data e horário' }));
    expect(screen.getByRole('heading', { name: 'Data e hora', level: 3 })).toHaveFocus();
  });
});
