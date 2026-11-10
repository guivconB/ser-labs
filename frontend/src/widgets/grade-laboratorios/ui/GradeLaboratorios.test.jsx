import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getLaboratorios } from '@/entities/laboratorio/api/laboratorioApi.js';
import { GradeLaboratorios } from './GradeLaboratorios.jsx';

jest.mock('@/entities/laboratorio/api/laboratorioApi.js');

const LABS = [
  {
    id: 1,
    area_codigo: 'TI',
    nome: 'Informática LAB 01',
    localizacao: 'Sala 701',
    capacidade: 50,
    descricao: 'Foco em computadores',
    ativo: true,
  },
  {
    id: 2,
    area_codigo: 'SAUDE',
    nome: 'Anatomia 1',
    localizacao: 'Sala 702',
    capacidade: 35,
    descricao: null,
    ativo: true,
  },
];

function renderGrade() {
  return render(
    <MemoryRouter>
      <GradeLaboratorios />
    </MemoryRouter>,
  );
}

describe('GradeLaboratorios', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getLaboratorios.mockResolvedValue(LABS);
  });

  it('lista os laboratórios com os detalhes de cada um', async () => {
    renderGrade();

    expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
    expect(screen.getByText('Anatomia 1')).toBeInTheDocument();
    expect(screen.getByText('50 alunos')).toBeInTheDocument();
    expect(screen.getByText('Foco em computadores')).toBeInTheDocument();
  });

  it('filtra por área', async () => {
    renderGrade();
    await screen.findByText('Informática LAB 01');

    fireEvent.click(screen.getByRole('radio', { name: 'Tecnologia' }));

    expect(screen.getByText('Informática LAB 01')).toBeInTheDocument();
    expect(screen.queryByText('Anatomia 1')).not.toBeInTheDocument();
  });

  it('mostra o estado vazio quando a lista vem sem laboratórios', async () => {
    getLaboratorios.mockResolvedValue([]);
    renderGrade();

    expect(await screen.findByText('Nenhum laboratório nesta área')).toBeInTheDocument();
  });

  it('mostra o erro e deixa tentar de novo', async () => {
    getLaboratorios.mockRejectedValueOnce(new Error('Servidor fora do ar'));
    renderGrade();

    expect(await screen.findByRole('alert')).toHaveTextContent('Servidor fora do ar');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
  });

  it('cada laboratório tem um link para o dashboard dele', async () => {
    renderGrade();

    const link = await screen.findByRole('link', { name: 'Ver dashboard de Informática LAB 01' });

    expect(link).toHaveAttribute('href', '/painel/tecnico/laboratorios/1');
  });
});
