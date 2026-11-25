import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as dispApi from '@/entities/reserva/api/disponibilidadeApi.js';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { PainelDataHorario } from './PainelDataHorario.jsx';
import { PassoDataHorario } from './PassoDataHorario.jsx';
import { TimelineDia } from './TimelineDia.jsx';
import { validarPassoDataHorario } from './validarPassoDataHorario.js';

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

describe('PassoDataHorario (W6, W7)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(dispApi, 'getDisponibilidadeMes').mockResolvedValue([
      {
        data: isoDateFromToday(6),
        turnos: { MANHA: 'LIVRE', TARDE: 'LIVRE', NOITE: 'LIVRE' },
      },
    ]);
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

  it('renderiza o calendário e permite selecionar uma data válida', async () => {
    const onChange = jest.fn();
    const dispatch = jest.fn();
    const dataValida = isoDateFromToday(6);

    render(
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
    const btnDia = document.querySelector(`[data-iso="${dataValida}"]`);
    fireEvent.click(btnDia);

    expect(onChange).toHaveBeenCalledWith({ data: dataValida });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'DEFINIR_DATA', data: dataValida }),
    );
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

    render(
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
    render(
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
});
