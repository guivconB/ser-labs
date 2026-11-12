import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { atualizarLaboratorio } from '@/entities/laboratorio';
import { LaboratorioModal } from './LaboratorioModal.jsx';

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('@/shared/ui/Toast', () => ({ useToast: () => mockToast }));
jest.mock('@/entities/laboratorio', () => ({
  FILTROS_DE_AREA: [
    { value: 'TODAS', label: 'Todas' },
    { value: 'SAUDE', label: 'Saúde' },
    { value: 'TI', label: 'TI' },
  ],
  criarLaboratorio: jest.fn(() => Promise.resolve({ id: 8 })),
  atualizarLaboratorio: jest.fn(() => Promise.resolve({ id: 1 })),
  excluirLaboratorio: jest.fn(() => Promise.resolve({ id: 1 })),
}));

describe('LaboratorioModal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('cria laboratório com os dados do formulário', async () => {
    const onSaved = jest.fn();
    render(
      <LaboratorioModal
        open
        perfil="TECNICO"
        onClose={jest.fn()}
        onSaved={onSaved}
        onDeleted={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Novo Lab' } });
    fireEvent.change(screen.getByLabelText('Capacidade'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(mockToast.success).toHaveBeenCalledWith('Laboratório criado com sucesso!');
  });

  it('permite editar e excluir apenas para Coordenação', async () => {
    const laboratorio = {
      id: 1,
      area_codigo: 'TI',
      nome: 'Lab 1',
      capacidade: 20,
      localizacao: '',
      descricao: '',
      ativo: true,
    };
    const onDeleted = jest.fn();
    render(
      <LaboratorioModal
        open
        laboratorio={laboratorio}
        perfil="COORDENACAO"
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onDeleted={onDeleted}
      />,
    );

    expect(screen.getByRole('button', { name: 'Excluir Laboratório' })).toBeInTheDocument();
    expect(screen.getByLabelText('Área')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Laboratório' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(1));
  });

  it('salva alterações no laboratório existente', async () => {
    const laboratorio = {
      id: 1,
      area_codigo: 'TI',
      nome: 'Lab 1',
      capacidade: 20,
      localizacao: '',
      descricao: '',
      ativo: true,
    };
    render(
      <LaboratorioModal
        open
        laboratorio={laboratorio}
        perfil="TECNICO"
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onDeleted={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lab atualizado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(atualizarLaboratorio).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ nome: 'Lab atualizado' }),
      ),
    );
  });
});
