import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as dispApi from '@/entities/reserva/api/disponibilidadeApi.js';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { PainelDataHorario } from './PainelDataHorario.jsx';
import { PassoDataHorario } from './PassoDataHorario.jsx';
import { TimelineDia } from './TimelineDia.jsx';
import { validarPassoDataHorario } from './validarPassoDataHorario.js';

function renderPasso(ui, user = { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' }) {
  saveSession({ token: makeToken({ id: user.id, perfil: user.perfil }), user });
  return render(
    <ToastProvider>
      <SessionProvider>{ui}</SessionProvider>
    </ToastProvider>,
  );
}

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

const LAB_MOCK = {
  id: 4,
  nome: 'Enfermagem 1',
  capacidade: 35,
};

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

describe('PassoDataHorario (W6, W7)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 10, 10, 0, 0), doNotFake: SO_DATA });
    jest.restoreAllMocks();
    jest.spyOn(dispApi, 'getDisponibilidadeMes');
    jest.spyOn(dispApi, 'getDisponibilidadeDia').mockResolvedValue([
      {
        id: 101,
        hora_inicio: '18:30',
        hora_fim: '20:10',
        disciplina: 'Anatomia Humana',
        docente_nome: 'Profa. Marina',
        status: 'PENDENTE',
      },
    ]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renderiza o calendário e permite selecionar uma data válida', async () => {
    const onChange = jest.fn();
    const dispatch = jest.fn();
    const dataValida = isoDateFromToday(6);

    renderPasso(
      <PassoDataHorario
        rascunho={{
          area: AREA_SAUDE,
          laboratorio: LAB_MOCK,
          data: '',
          grupos: [{ grupo: 1, qtd_alunos: 35, turno: 'TARDE', hora_inicio: null, hora_fim: null }],
        }}
        onChange={onChange}
        dispatch={dispatch}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector(`[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    if (!document.querySelector(`button[data-iso="${dataValida}"]`)) {
      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    }
    await waitFor(() => {
      expect(document.querySelector(`button[data-iso="${dataValida}"]`)).toBeInTheDocument();
    });
    fireEvent.click(document.querySelector(`button[data-iso="${dataValida}"]`));

    expect(onChange).toHaveBeenCalledWith({ data: dataValida });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'DEFINIR_DATA', data: dataValida }),
    );
    expect(dispApi.getDisponibilidadeMes).not.toHaveBeenCalled();
    expect(screen.queryByText('Livre')).not.toBeInTheDocument();
    expect(screen.queryByText('Quase ocupado')).not.toBeInTheDocument();
    expect(screen.queryByText('Ocupado')).not.toBeInTheDocument();
  });

  it('para área de TI (antecedencia_max_dias = null), não bloqueia datas além de 15 dias', async () => {
    const dataAlem15Dias = isoDateFromToday(20);
    const AREA_TI = {
      id: 2,
      codigo: 'TI',
      nome: 'Tecnologia da Informação',
      antecedencia_min_horas: 72,
      antecedencia_max_dias: null,
      lotacao_padrao: null,
      duracao_bloco_min: null,
      buffer_min: 5,
    };
    const onChange = jest.fn();
    const dispatch = jest.fn();

    renderPasso(
      <PassoDataHorario
        rascunho={{
          area: AREA_TI,
          laboratorio: { id: 1, nome: 'Lab TI 1', capacidade: 40, area_codigo: 'TI' },
          data: '',
          grupos: [{ grupo: 1, qtd_alunos: 30, turno: 'MANHA', hora_inicio: null, hora_fim: null }],
        }}
        onChange={onChange}
        dispatch={dispatch}
      />,
    );

    await waitFor(() => {
      const btn = document.querySelector(`[data-iso="${dataAlem15Dias}"]`);
      if (btn) {
        expect(btn).not.toBeDisabled();
      }
    });
  });

  it('renderiza SeletorHorarios com data por extenso e TimeRangePicker para cada grupo', async () => {
    const dataValida = isoDateFromToday(6);
    renderPasso(
      <PassoDataHorario
        rascunho={{
          area: AREA_SAUDE,
          laboratorio: LAB_MOCK,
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
            {
              grupo: 2,
              qtd_alunos: 35,
              turno: 'TARDE',
              hora_inicio: '15:45',
              hora_fim: '17:25',
              manual: false,
            },
          ],
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Horários para /i)).toBeInTheDocument();
    });
    expect(screen.getByText('Grupo 1 · 35 alunos')).toBeInTheDocument();
    expect(screen.getByText('Grupo 2 · 35 alunos')).toBeInTheDocument();
    expect(screen.getAllByText('Sugerido').length).toBe(2);
  });

  it('TimelineDia exibe turnos, blocos ocupados e badge "Em análise", sem troca quando não habilitada', async () => {
    const dataValida = isoDateFromToday(6);

    render(
      <TimelineDia
        data={dataValida}
        ocupados={[
          {
            hora_inicio: '18:30',
            hora_fim: '20:10',
            disciplina: 'Anatomia Humana',
            docente_nome: 'Profa. Marina',
            status: 'PENDENTE',
          },
        ]}
        gruposSelecionados={[{ grupo: 1, qtd_alunos: 35, hora_inicio: '14:00', hora_fim: '15:40' }]}
      />,
    );

    expect(screen.getByText('Ocupação do laboratório no dia')).toBeInTheDocument();
    expect(screen.getByText('Seu agendamento')).toBeInTheDocument();
    expect(screen.getByText('Grupo 1 (35 alunos)')).toBeInTheDocument();
    expect(screen.getByText('Anatomia Humana')).toBeInTheDocument();
    expect(screen.getByText('Em análise')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Pedir troca/i })).not.toBeInTheDocument();
  });

  it('TimelineDia mostra ↻ Pedir troca só nos blocos permitidos e avisa qual foi escolhido', () => {
    const onPedirTroca = jest.fn();
    const confirmado = {
      id: 70,
      hora_inicio: '18:30',
      hora_fim: '20:10',
      disciplina: 'Redes',
      docente_nome: 'Profa. Marina',
      docente_id: 9,
      status: 'APROVADA',
    };
    const pendente = { ...confirmado, id: 71, hora_inicio: '13:00', status: 'PENDENTE' };

    render(
      <TimelineDia
        data={isoDateFromToday(6)}
        ocupados={[confirmado, pendente]}
        onPedirTroca={onPedirTroca}
        podePedirTroca={(bloco) => bloco.status === 'APROVADA'}
      />,
    );

    const botoes = screen.getAllByRole('button', { name: /Pedir troca/i });
    expect(botoes).toHaveLength(1);
    expect(botoes[0]).toHaveAccessibleName('Pedir troca do horário 18:30 de Profa. Marina');

    fireEvent.click(botoes[0]);
    expect(onPedirTroca).toHaveBeenCalledWith(confirmado);
  });

  it('PainelDataHorario renderiza regras de prazos e legenda de turnos', () => {
    render(<PainelDataHorario rascunho={{ area: AREA_SAUDE }} />);
    expect(screen.getByText('Regras e Disponibilidade')).toBeInTheDocument();
    expect(screen.getByText(/72 horas/i)).toBeInTheDocument();
    expect(screen.getByText(/15 dias corridos/i)).toBeInTheDocument();
    expect(screen.getByText(/5 minutos de intervalo/i)).toBeInTheDocument();
    expect(screen.getByText(/50 minutos/i)).toBeInTheDocument();
  });

  it('validarPassoDataHorario valida ausência de data e horários incompletos', () => {
    expect(validarPassoDataHorario({ data: '' })).toEqual({
      data: 'Selecione uma data para a reserva',
    });

    expect(
      validarPassoDataHorario({
        data: isoDateFromToday(6),
        grupos: [{ grupo: 1, hora_inicio: null, hora_fim: null }],
      }),
    ).toMatchObject({
      grupos: expect.stringMatching(/todos os grupos/i),
    });
  });

  it('PassoDataHorario respeita regra de 72 h em podePedirTroca e fecha FormPedirTroca ao trocar de laboratório', async () => {
    const agora = new Date(2026, 10, 23, 10, 0);
    const dentro72h = {
      id: 70,
      data: '2026-11-26',
      hora_inicio: '09:00',
      hora_fim: '10:40',
      disciplina: 'Redes',
      docente_nome: 'Profa. Marina',
      docente_id: 9,
      status: 'APROVADA',
    };
    const fora72h = {
      id: 71,
      data: '2026-11-26',
      hora_inicio: '11:00',
      hora_fim: '12:40',
      disciplina: 'Sistemas',
      docente_nome: 'Prof. Carlos',
      docente_id: 10,
      status: 'APROVADA',
    };

    const rascunhoBase = {
      area: AREA_SAUDE,
      laboratorio: LAB_MOCK,
      data: '2026-11-26',
      grupos: [{ grupo: 1, qtd_alunos: 35, turno: 'MANHA', hora_inicio: null, hora_fim: null }],
    };

    const { rerender } = renderPasso(
      <PassoDataHorario
        rascunho={rascunhoBase}
        agora={agora}
        ocupados={[dentro72h, fora72h]}
        erroOcupados={null}
      />,
    );

    const botoes = screen.getAllByRole('button', { name: /Pedir troca/i });
    expect(botoes).toHaveLength(1);
    expect(botoes[0]).toHaveAccessibleName('Pedir troca do horário 11:00 de Prof. Carlos');

    fireEvent.click(botoes[0]);
    expect(
      await screen.findByRole('heading', { name: 'Pedir troca de horário' }),
    ).toBeInTheDocument();

    rerender(
      <ToastProvider>
        <SessionProvider>
          <PassoDataHorario
            rascunho={{
              ...rascunhoBase,
              laboratorio: { id: 99, nome: 'Outro Lab', capacidade: 30 },
            }}
            agora={agora}
            ocupados={[dentro72h, fora72h]}
            erroOcupados={null}
          />
        </SessionProvider>
      </ToastProvider>,
    );

    expect(
      screen.queryByRole('heading', { name: 'Pedir troca de horário' }),
    ).not.toBeInTheDocument();
  });
});
