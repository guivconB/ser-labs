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

  it('não oferece "Tentar de novo" quando o laboratório não existe (404)', async () => {
    getDashboardLaboratorio.mockRejectedValueOnce(
      Object.assign(new Error('Laboratório não encontrado'), { status: 404 }),
    );
    render(<DashboardLaboratorio laboratorioId={999} />);

    expect(
      await screen.findByRole('heading', { name: 'Laboratório não encontrado' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
  });

  it('aceita dois docentes com o mesmo nome sem repetir a key', async () => {
    const erroDoReact = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDashboardLaboratorio.mockResolvedValue({
      ...DASHBOARD,
      professores_frequentes: [
        { docente_id: 1, docente_nome: 'Prof. Silva', total: 5 },
        { docente_id: 2, docente_nome: 'Prof. Silva', total: 3 },
      ],
    });
    render(<DashboardLaboratorio laboratorioId={1} />);

    expect(await screen.findAllByText('Prof. Silva')).toHaveLength(2);
    expect(erroDoReact).not.toHaveBeenCalled();
    erroDoReact.mockRestore();
  });

  it('mostra o nome de todos os status de reserva', async () => {
    const base = DASHBOARD.agendamentos_semana[0];
    getDashboardLaboratorio.mockResolvedValue({
      ...DASHBOARD,
      agendamentos_semana: ['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'].map(
        (status, indice) => ({ ...base, reserva_id: indice, status }),
      ),
    });
    render(<DashboardLaboratorio laboratorioId={1} />);

    for (const texto of ['Pendente', 'Aprovada', 'Rejeitada', 'Cancelada']) {
      expect(await screen.findByText(texto)).toBeInTheDocument();
    }
  });

  it('mostra o erro e deixa tentar de novo', async () => {
    getDashboardLaboratorio.mockRejectedValueOnce(new Error('Falha de rede'));
    render(<DashboardLaboratorio laboratorioId={99} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Falha de rede');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('heading', { name: 'Informática LAB 01' })).toBeInTheDocument();
  });

  it('reserva sem status mostra "—" com estilo neutro, sem quebrar a tela', async () => {
    getDashboardLaboratorio.mockResolvedValueOnce({
      ...DASHBOARD,
      agendamentos_semana: [{ ...DASHBOARD.agendamentos_semana[0], status: null }],
    });
    render(<DashboardLaboratorio laboratorioId={1} />);

    const status = await screen.findByText('—', { selector: '.dash-lab__status' });
    expect(status).toHaveClass('dash-lab__status--desconhecido');
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
  });
});
