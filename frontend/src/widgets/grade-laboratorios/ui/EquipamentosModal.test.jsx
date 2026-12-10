import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '@/shared/ui/Toast';
import {
  atualizarEquipamento,
  criarEquipamento,
  getEquipamentosLaboratorio,
  removerEquipamento,
} from '@/entities/laboratorio';
import { EquipamentosModal } from './EquipamentosModal.jsx';

jest.mock('@/entities/laboratorio', () => ({
  getEquipamentosLaboratorio: jest.fn(),
  criarEquipamento: jest.fn(),
  atualizarEquipamento: jest.fn(),
  removerEquipamento: jest.fn(),
}));

const LAB = { id: 5, nome: 'Lab Anatomia' };

function renderModal(props = {}) {
  return render(
    <ToastProvider>
      <EquipamentosModal open onClose={jest.fn()} laboratorio={LAB} {...props} />
    </ToastProvider>,
  );
}

describe('EquipamentosModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lista equipamentos do laboratório e exibe estado vazio quando não há itens', async () => {
    getEquipamentosLaboratorio.mockResolvedValueOnce([]);
    renderModal();

    expect(await screen.findByText('Nenhum equipamento cadastrado')).toBeInTheDocument();

    getEquipamentosLaboratorio.mockResolvedValueOnce([
      {
        id: 1,
        nome: 'Microscópio',
        patrimonio: 'PAT-10',
        quantidade: 3,
        estado: 'EM_MANUTENCAO',
        descricao: 'Binocular',
      },
    ]);
    renderModal();

    expect(await screen.findByText('Microscópio')).toBeInTheDocument();
    expect(screen.getByText('PAT-10')).toBeInTheDocument();
    expect(screen.getByText('Em manutenção')).toBeInTheDocument();
  });

  it('cria, edita e remove equipamento', async () => {
    getEquipamentosLaboratorio
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 10,
          nome: 'Osciloscópio',
          patrimonio: 'PAT-22',
          quantidade: 2,
          estado: 'OPERACIONAL',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 10,
          nome: 'Osciloscópio Digital',
          patrimonio: 'PAT-22',
          quantidade: 2,
          estado: 'INATIVO',
        },
      ])
      .mockResolvedValueOnce([]);

    criarEquipamento.mockResolvedValueOnce({ id: 10 });
    atualizarEquipamento.mockResolvedValueOnce({ id: 10 });
    removerEquipamento.mockResolvedValueOnce({ message: 'Equipamento removido com sucesso' });

    renderModal();
    await screen.findByText('Nenhum equipamento cadastrado');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo equipamento' }));
    fireEvent.change(screen.getByLabelText('Nome *'), { target: { value: 'Osciloscópio' } });
    fireEvent.change(screen.getByLabelText('Patrimônio'), { target: { value: 'PAT-22' } });
    fireEvent.change(screen.getByLabelText('Quantidade *'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() => {
      expect(criarEquipamento).toHaveBeenCalledWith(5, {
        nome: 'Osciloscópio',
        patrimonio: 'PAT-22',
        quantidade: 2,
        estado: 'OPERACIONAL',
        descricao: null,
      });
    });

    expect(await screen.findByText('Osciloscópio')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Osciloscópio' }));
    fireEvent.change(screen.getByLabelText('Nome *'), {
      target: { value: 'Osciloscópio Digital' },
    });
    fireEvent.change(screen.getByLabelText('Estado *'), { target: { value: 'INATIVO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(atualizarEquipamento).toHaveBeenCalledWith(10, {
        nome: 'Osciloscópio Digital',
        patrimonio: 'PAT-22',
        quantidade: 2,
        estado: 'INATIVO',
        descricao: null,
      });
    });

    expect(await screen.findByText('Osciloscópio Digital')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remover Osciloscópio Digital' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));

    await waitFor(() => {
      expect(removerEquipamento).toHaveBeenCalledWith(10);
    });
  });
});
