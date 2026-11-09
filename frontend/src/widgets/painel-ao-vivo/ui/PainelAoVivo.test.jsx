import { act, fireEvent, render, screen } from '@testing-library/react';
import { getStatusAoVivo } from '@/entities/laboratorio/api/laboratorioApi.js';
import { INTERVALO_ATUALIZACAO_MS } from '../model/config.js';
import { PainelAoVivo } from './PainelAoVivo.jsx';

jest.mock('@/entities/laboratorio/api/laboratorioApi.js');

const LABS = [
  {
    id: 1,
    area_codigo: 'TI',
    nome: 'Informática LAB 01',
    localizacao: 'Sala 701',
    status: {
      situacao: 'EM_AULA',
      docente: 'Prof. Diego',
      disciplina: 'Banco de Dados',
      hora_inicio: '18:30',
      hora_fim: '20:10',
    },
  },
  {
    id: 2,
    area_codigo: 'SAUDE',
    nome: 'Anatomia 1',
    localizacao: 'Sala 702',
    status: { situacao: 'LIVRE', proxima_reserva: '19:30' },
  },
  {
    id: 3,
    area_codigo: 'SAUDE',
    nome: 'Enfermagem 1',
    localizacao: 'Sala 501',
    status: { situacao: 'EM_MANUTENCAO' },
  },
];

describe('PainelAoVivo', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getStatusAoVivo.mockResolvedValue(LABS);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('mostra todos os laboratórios e o resumo por situação', async () => {
    render(<PainelAoVivo />);

    expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
    expect(screen.getByText('Anatomia 1')).toBeInTheDocument();
    expect(screen.getByText('Enfermagem 1')).toBeInTheDocument();
    expect(screen.getByText('1 em aula')).toBeInTheDocument();
    expect(screen.getByText('1 livres')).toBeInTheDocument();
    expect(screen.getByText('1 em manutenção')).toBeInTheDocument();
  });

  it('filtra por área', async () => {
    render(<PainelAoVivo />);
    await screen.findByText('Informática LAB 01');

    fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

    expect(screen.queryByText('Informática LAB 01')).not.toBeInTheDocument();
    expect(screen.getByText('Anatomia 1')).toBeInTheDocument();
    expect(screen.getByText('0 em aula')).toBeInTheDocument();
  });

  it('atualiza sozinho de tempos em tempos', async () => {
    jest.useFakeTimers();
    render(<PainelAoVivo />);
    await screen.findByText('Informática LAB 01');
    expect(getStatusAoVivo).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(INTERVALO_ATUALIZACAO_MS);
    });

    expect(getStatusAoVivo).toHaveBeenCalledTimes(2);
  });

  it('se a primeira carga falhar, mostra o erro e deixa tentar de novo', async () => {
    getStatusAoVivo.mockRejectedValueOnce(new Error('Servidor fora do ar'));
    render(<PainelAoVivo />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Servidor fora do ar');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('se uma atualização falhar, mantém os últimos dados e avisa', async () => {
    jest.useFakeTimers();
    render(<PainelAoVivo />);
    await screen.findByText('Informática LAB 01');

    getStatusAoVivo.mockRejectedValueOnce(new Error('Falhou'));
    await act(async () => {
      jest.advanceTimersByTime(INTERVALO_ATUALIZACAO_MS);
    });

    expect(screen.getByText('Informática LAB 01')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando os últimos dados');
  });
});
