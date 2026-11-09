import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createUser, deactivateUser, listUsers, updateUser } from '@/entities/user';
import { ApiError } from '@/shared/api';
import { ToastProvider } from '@/shared/ui/Toast';
import { GestaoUsuarios } from './GestaoUsuarios.jsx';

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  listUsers: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  deactivateUser: jest.fn(),
  useSession: jest.fn(() => ({
    user: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
    isAuthenticated: true,
  })),
}));

const MOCK_USUARIOS = [
  {
    id: 1,
    nome: 'Coordenação Geral',
    email: 'coordenacao@serlabs.edu.br',
    matricula: 'COORD-001',
    perfil: 'COORDENACAO',
    curso_vinculado: null,
    setor: 'Coordenação Acadêmica',
    turno: null,
    area_id: null,
    ativo: true,
  },
  {
    id: 2,
    nome: 'Prof. Diego',
    email: 'docente@serlabs.edu.br',
    matricula: 'DOC-002',
    perfil: 'DOCENTE',
    curso_vinculado: 'Engenharia de Software',
    setor: null,
    turno: null,
    area_id: null,
    ativo: true,
  },
  {
    id: 3,
    nome: 'Carla Técnica',
    email: 'tecnico@serlabs.edu.br',
    matricula: 'TEC-003',
    perfil: 'TECNICO',
    curso_vinculado: null,
    setor: null,
    turno: 'MANHA',
    area_id: 1,
    ativo: true,
  },
  {
    id: 4,
    nome: 'Marcos Inativo',
    email: 'marcos.inativo@serlabs.edu.br',
    matricula: 'DOC-004',
    perfil: 'DOCENTE',
    curso_vinculado: null,
    setor: null,
    turno: null,
    area_id: null,
    ativo: false,
  },
];

function renderWidget() {
  return render(
    <ToastProvider>
      <GestaoUsuarios />
    </ToastProvider>,
  );
}

describe('GestaoUsuarios Widget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listUsers.mockResolvedValue({ data: MOCK_USUARIOS });
  });

  it('renderiza a lista de usuários na tabela e os cards', async () => {
    renderWidget();

    expect(await screen.findByRole('table')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('Prof. Diego')).toBeInTheDocument();
    expect(within(table).getByText('coordenacao@serlabs.edu.br')).toBeInTheDocument();
    expect(within(table).getByText('Carla Técnica')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Usuários' })).toBeInTheDocument();
  });

  it('permite filtrar usuários por busca textual', async () => {
    renderWidget();

    await screen.findByRole('table');

    const searchInput = screen.getByPlaceholderText('Buscar por nome ou e-mail...');
    fireEvent.change(searchInput, { target: { value: 'Carla' } });

    const table = screen.getByRole('table');
    expect(within(table).getByText('Carla Técnica')).toBeInTheDocument();
    expect(within(table).queryByText('Prof. Diego')).not.toBeInTheDocument();
  });

  it('permite filtrar usuários por perfil e situação', async () => {
    renderWidget();

    await screen.findByRole('table');

    // Filtra por Técnico
    const radioTecnico = screen.getByRole('radio', { name: 'Técnico' });
    fireEvent.click(radioTecnico);

    const table = screen.getByRole('table');
    expect(within(table).getByText('Carla Técnica')).toBeInTheDocument();
    expect(within(table).queryByText('Prof. Diego')).not.toBeInTheDocument();
    expect(within(table).queryByText('Coordenação Geral')).not.toBeInTheDocument();

    // Filtra por Inativos
    const radioInativos = screen.getByRole('radio', { name: 'Inativos' });
    fireEvent.click(radioInativos);

    // Carla é ativa, então não deve aparecer
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum usuário encontrado')).toBeInTheDocument();

    // Volta para todos os perfis com situação Inativos
    fireEvent.click(screen.getByRole('radio', { name: 'Todos os perfis' }));
    const tableAfter = await screen.findByRole('table');
    expect(within(tableAfter).getByText('Marcos Inativo')).toBeInTheDocument();
  });

  it('exibe ErrorState e botão de tentar de novo quando a requisição falha', async () => {
    listUsers.mockRejectedValueOnce(new ApiError('Falha no servidor', 500));

    renderWidget();

    expect(await screen.findByText('Falha no servidor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();

    listUsers.mockResolvedValueOnce({ data: MOCK_USUARIOS });
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Prof. Diego')).toBeInTheDocument();
  });

  it('cria usuário com sucesso, exibe toast e abre modal com a senha temporária', async () => {
    createUser.mockResolvedValueOnce({
      message: 'Conta criada',
      data: {
        id: 10,
        nome: 'Dra. Julia',
        email: 'julia@serlabs.edu.br',
        perfil: 'DOCENTE',
      },
      tempPassword: 'senha-temporaria-secreta-123',
    });

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));

    const dialog = screen.getByRole('dialog', { name: 'Novo usuário' });
    expect(dialog).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Dra. Julia' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'Julia@SERLABS.edu.br' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Dra. Julia',
          email: 'julia@serlabs.edu.br',
          perfil: 'DOCENTE',
        }),
      );
    });

    // Modal de senha temporária deve abrir
    expect(
      await screen.findByRole('dialog', { name: 'Conta criada com sucesso' }),
    ).toBeInTheDocument();
    expect(screen.getByText('senha-temporaria-secreta-123')).toBeInTheDocument();
    expect(screen.getByText(/esta senha temporária só é exibida/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar senha' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Entendido, fechar' }));
    expect(
      screen.queryByRole('dialog', { name: 'Conta criada com sucesso' }),
    ).not.toBeInTheDocument();
  });

  it('exibe erro retornado pela API ao falhar na criação', async () => {
    createUser.mockRejectedValueOnce(
      new ApiError('Já existe um usuário com este email ou matrícula', 409),
    );

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));

    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Novo' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'duplicado@serlabs.edu.br' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    const errorElements = await screen.findAllByText(
      'Já existe um usuário com este email ou matrícula',
    );
    expect(errorElements.length).toBeGreaterThan(0);
  });

  it('permite editar um usuário e envia somente nome e email no PUT', async () => {
    updateUser.mockResolvedValueOnce({
      message: 'Usuário atualizado com sucesso',
      data: { id: 2, nome: 'Prof. Diego Modificado', email: 'diego.mod@serlabs.edu.br' },
    });

    renderWidget();
    await screen.findByRole('table');

    const editButtons = screen.getAllByRole('button', { name: 'Editar Prof. Diego' });
    fireEvent.click(editButtons[0]);

    expect(screen.getByRole('dialog', { name: 'Editar usuário' })).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText('Nome completo');
    fireEvent.change(nameInput, { target: { value: 'Prof. Diego Modificado' } });

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledWith(2, {
        nome: 'Prof. Diego Modificado',
        email: 'docente@serlabs.edu.br',
      });
    });
  });

  it('desativação pede confirmação via ConfirmDialog e chama deactivateUser', async () => {
    deactivateUser.mockResolvedValueOnce({ message: 'Usuário desativado' });

    renderWidget();
    await screen.findByRole('table');

    const deactivateButtons = screen.getAllByRole('button', { name: 'Desativar Prof. Diego' });
    fireEvent.click(deactivateButtons[0]);

    const confirmModal = screen.getByRole('dialog', { name: 'Desativar usuário' });
    expect(confirmModal).toBeInTheDocument();
    expect(
      screen.getByText(/Tem certeza que deseja desativar o usuário "Prof. Diego"/i),
    ).toBeInTheDocument();

    // Clica no botão Desativar do modal
    const confirmButton = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deactivateUser).toHaveBeenCalledWith(2);
    });
  });

  it('impede que a Coordenação desative a própria conta', async () => {
    renderWidget();
    await screen.findByRole('table');

    const selfDeactivateButtons = screen.getAllByRole('button', {
      name: 'Você não pode desativar a própria conta',
    });

    expect(selfDeactivateButtons[0]).toBeDisabled();
  });
});
