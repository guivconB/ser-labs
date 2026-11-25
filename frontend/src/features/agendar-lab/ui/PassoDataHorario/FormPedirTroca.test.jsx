import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as reservaApi from '@/entities/reserva';
import * as trocaApi from '@/entities/troca';
import { ToastProvider } from '@/shared/ui/Toast';
import { blocosParaOferecer } from '../../model/troca.js';
import { FormPedirTroca } from './FormPedirTroca.jsx';

jest.mock('@/entities/reserva', () => ({
  getMinhasReservas: jest.fn(),
}));

jest.mock('@/entities/troca', () => ({
  ...jest.requireActual('@/entities/troca/model/labels.js'),
  solicitarTroca: jest.fn(),
}));

// 23/11/2026 10:00 local: o limite das 72 h é 26/11 10:00
const AGORA = new Date(2026, 10, 23, 10, 0);

const ALVO = {
  id: 70,
  data: '2026-12-01',
  hora_inicio: '18:30',
  hora_fim: '20:10',
  docente_nome: 'Profa. Marina',
  disciplina: 'Redes',
};

const MEU_BLOCO = {
  id: 3,
  bloco_id: 81,
  data: '2026-12-03',
  hora_inicio: '07:30',
  hora_fim: '09:10',
  status: 'APROVADA',
  laboratorio_id: 1,
  disciplina: 'Banco de Dados',
};

function rascunho(area = 'TI') {
  return {
    laboratorio: { id: 1, nome: 'Informática 01' },
    area: { codigo: area, antecedencia_min_horas: 72 },
    turma: { curso: 'Sistemas', disciplina: 'BD', qtd_alunos: 30 },
    pap_codigo: '',
  };
}

function renderForm(props = {}) {
  const onFechar = jest.fn();
  render(
    <ToastProvider>
      <FormPedirTroca
        alvo={ALVO}
        rascunho={rascunho()}
        agora={AGORA}
        onFechar={onFechar}
        {...props}
      />
    </ToastProvider>,
  );
  return { onFechar };
}

describe('blocosParaOferecer', () => {
  it('fica só com meus blocos aprovados no mesmo laboratório e fora das 72 h', () => {
    const lista = [
      MEU_BLOCO,
      { ...MEU_BLOCO, bloco_id: 82, status: 'PENDENTE' },
      { ...MEU_BLOCO, bloco_id: 83, laboratorio_id: 2 },
      { ...MEU_BLOCO, bloco_id: 84, data: '2026-11-26', hora_inicio: '09:00' },
      { ...MEU_BLOCO, bloco_id: 85, data: '2026-11-26T00:00:00.000Z', hora_inicio: '10:30' },
    ];

    expect(blocosParaOferecer(lista, 1, AGORA).map((bloco) => bloco.id)).toEqual([81, 85]);
  });
});

describe('FormPedirTroca', () => {
  beforeEach(() => {
    trocaApi.solicitarTroca.mockResolvedValue({ id: 5, status: 'PENDENTE' });
  });

  it('com horário para oferecer, envia uma troca mútua e fecha', async () => {
    reservaApi.getMinhasReservas.mockResolvedValue([MEU_BLOCO]);
    const { onFechar } = renderForm();

    expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
    const select = await screen.findByLabelText('Horário que você oferece');

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(await screen.findByText('Escolha o horário que você oferece')).toBeInTheDocument();
    expect(trocaApi.solicitarTroca).not.toHaveBeenCalled();

    fireEvent.change(select, { target: { value: '81' } });
    fireEvent.change(screen.getByLabelText('Mensagem para o professor (opcional)'), {
      target: { value: 'Pode ser?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    await waitFor(() => expect(onFechar).toHaveBeenCalled());
    expect(trocaApi.solicitarTroca).toHaveBeenCalledWith(
      expect.objectContaining({ blocoAlvoId: 70, blocoOferecidoId: 81, mensagem: 'Pode ser?' }),
    );
  });

  it('sem horário para oferecer, abre em "Só pedir" com os dados da turma preenchidos', async () => {
    reservaApi.getMinhasReservas.mockResolvedValue([]);
    const { onFechar } = renderForm();

    expect(await screen.findByLabelText('Só pedir')).toBeChecked();
    expect(screen.getByLabelText('Curso')).toHaveValue('Sistemas');
    expect(screen.getByLabelText('Quantidade de alunos')).toHaveValue(30);

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    await waitFor(() => expect(onFechar).toHaveBeenCalled());
    expect(trocaApi.solicitarTroca).toHaveBeenCalledWith(
      expect.objectContaining({ blocoAlvoId: 70, blocoOferecidoId: null, curso: 'Sistemas' }),
    );
  });

  it('em Saúde exige disciplina e código da PAP e mostra o erro do servidor', async () => {
    reservaApi.getMinhasReservas.mockResolvedValue([]);
    renderForm({
      rascunho: { ...rascunho('SAUDE'), turma: { curso: 'Enfermagem', qtd_alunos: 20 } },
    });

    await screen.findByLabelText('Código da PAP');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(await screen.findByText('Informe a disciplina')).toBeInTheDocument();
    expect(screen.getByText('Informe o código da PAP')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Disciplina'), { target: { value: 'Anatomia' } });
    fireEvent.change(screen.getByLabelText('Código da PAP'), { target: { value: 'PAP-9' } });
    trocaApi.solicitarTroca.mockRejectedValueOnce(
      new Error('A troca só pode ser feita com mais de 72 horas de antecedência'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/72 horas/);
  });

  it('valida quantidade inteira e lotação máxima do laboratório', async () => {
    reservaApi.getMinhasReservas.mockResolvedValue([]);
    renderForm({
      rascunho: {
        ...rascunho('TI'),
        laboratorio: { id: 1, nome: 'Informática 01', capacidade: 30 },
        turma: { curso: 'Sistemas', qtd_alunos: 45 },
      },
    });

    await screen.findByLabelText('Só pedir');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(
      await screen.findByText('A capacidade máxima deste laboratório é de 30 alunos'),
    ).toBeInTheDocument();

    const qtdInput = screen.getByLabelText('Quantidade de alunos');
    fireEvent.change(qtdInput, { target: { value: '12.5' } });
    expect(
      screen.queryByText('A capacidade máxima deste laboratório é de 30 alunos'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(
      await screen.findByText('Informe uma quantidade inteira de alunos (mínimo 1)'),
    ).toBeInTheDocument();
  });

  it('exibe erro explícito com botão Tentar de novo quando getMinhasReservas falha', async () => {
    reservaApi.getMinhasReservas
      .mockRejectedValueOnce(new Error('Falha ao buscar seus horários'))
      .mockResolvedValueOnce([MEU_BLOCO]);

    renderForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Falha ao buscar seus horários');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByLabelText('Horário que você oferece')).toBeInTheDocument();
  });
});
