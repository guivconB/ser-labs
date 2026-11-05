import { fireEvent, render, screen } from '@testing-library/react';
import { getDashboardLaboratorio } from '@/entities/laboratorio/api/laboratorioApi.js';
import { DashboardLaboratorio } from './DashboardLaboratorio.jsx';

jest.mock('@/entities/laboratorio/api/laboratorioApi.js');

const DASHBOARD = {
  laboratorio: { id: 1, nome: 'Informática LAB 01', localizacao: 'Sala 701', area_codigo: 'TI' },
  periodo: 'SEMANA',
  total_agendamentos: 14,
  professores_frequentes: [
    { docente_id: 1, docente_nome: 'Prof. Diego', total: 8 },
    { docente_id: 2, docente_nome: 'Profa. Marina', total: 4 },
  ],
  horarios_mais_solicitados: [{ hora_inicio: '18:30', total: 9 }],
  agendamentos_semana: [
    {
      reserva_id: 10,
      data: '2000-01-01',
      hora_inicio: '18:30',
      hora_fim: '20:10',
      docente_nome: 'Prof. Diego',
      disciplina: 'Banco de Dados',
      status: 'APROVADA',
    },
  ],
};

describe('DashboardLaboratorio', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getDashboardLaboratorio.mockResolvedValue(DASHBOARD);
  });

  it('mostra o laboratório, os números e a lista da semana', async () => {
    render(<DashboardLaboratorio laboratorioId={1} />);

    expect(await screen.findByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
    expect(screen.getByText('Sala 701')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
    expect(screen.getByText('Horário mais solicitado')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(getDashboardLaboratorio).toHaveBeenCalledWith(1, 'SEMANA');
  });

  it('busca de novo ao trocar o período', async () => {
    render(<DashboardLaboratorio laboratorioId={1} />);
    await screen.findByRole('heading', { name: 'Informática LAB 01' });

    fireEvent.click(screen.getByRole('radio', { name: 'Mês' }));

    expect(await screen.findByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
    expect(getDashboardLaboratorio).toHaveBeenLastCalledWith(1, 'MES');
  });

  it('mostra o erro e deixa tentar de novo', async () => {
    getDashboardLaboratorio.mockRejectedValueOnce(new Error('Laboratório não encontrado'));
    render(<DashboardLaboratorio laboratorioId={99} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Laboratório não encontrado');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
  });
});
