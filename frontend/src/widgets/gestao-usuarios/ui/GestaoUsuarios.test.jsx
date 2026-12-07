import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getAreas } from '@/entities/area';
import {
  createUser,
  deactivateUser,
  importUsersCsv,
  listUsers,
  reactivateUser,
  updateUser,
} from '@/entities/user';
import { ApiError } from '@/shared/api';
import * as sessionLib from '@/shared/lib/session.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { GestaoUsuarios } from './GestaoUsuarios.jsx';
import { SenhaTemporariaModal } from './SenhaTemporariaModal.jsx';

jest.mock('@/entities/area', () => ({ getAreas: jest.fn() }));

const AREAS = [
  { id: 1, codigo: 'SAUDE', nome: 'Saúde' },
  { id: 2, codigo: 'TI', nome: 'Tecnologia da Informação' },
];

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  listUsers: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  deactivateUser: jest.fn(),
  reactivateUser: jest.fn(),
  importUsersCsv: jest.fn(),
  useSession: jest.fn(() => ({
    user: {
      id: 1,
      nome: 'Coordenação Geral',
      email: 'coordenacao@serlabs.edu.br',
      perfil: 'COORDENACAO',
    },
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
  {
    id: 5,
    nome: 'Ana "Aninha" Souza',
    email: 'aninha@serlabs.edu.br',
    matricula: 'DOC-005',
    perfil: 'DOCENTE',
    curso_vinculado: 'Letras',
    setor: null,
    turno: null,
    area_id: null,
    ativo: true,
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
    getAreas.mockResolvedValue(AREAS);
  });

  it('se as áreas não carregam, o cadastro de Técnico avisa e não chuta ids', async () => {
    getAreas.mockRejectedValue(new Error('sem rede'));

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Perfil de acesso' }), {
      target: { value: 'TECNICO' },
    });

    const areaSelect = screen.getByRole('combobox', { name: 'Área de atuação' });
    expect(areaSelect).toBeDisabled();
    expect(await screen.findByText(/Não foi possível carregar as áreas/)).toBeInTheDocument();
    expect(within(areaSelect).queryAllByRole('option', { name: /Saúde|Tecnologia/ })).toHaveLength(
      0,
    );
  });

  it('com as áreas carregadas, o Técnico escolhe a área vinda do backend', async () => {
    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Perfil de acesso' }), {
      target: { value: 'TECNICO' },
    });

    const areaSelect = screen.getByRole('combobox', { name: 'Área de atuação' });
    await waitFor(() => expect(areaSelect).toBeEnabled());
    expect(within(areaSelect).getByRole('option', { name: 'Saúde' })).toBeInTheDocument();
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

  it('permite filtrar usuários por perfil e situação com rótulo "Todos"', async () => {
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
    const perfilGroup = screen.getByRole('radiogroup', { name: 'Filtrar por perfil' });
    fireEvent.click(within(perfilGroup).getByRole('radio', { name: 'Todos' }));

    const tableAfter = await screen.findByRole('table');
    expect(within(tableAfter).getByText('Marcos Inativo')).toBeInTheDocument();
  });

  it('exibe ErrorState e botão de tentar de novo quando a requisição falha inicialmente', async () => {
    listUsers.mockRejectedValueOnce(new ApiError('Falha no servidor', 500));

    renderWidget();

    expect(await screen.findByText('Falha no servidor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();

    listUsers.mockResolvedValueOnce({ data: MOCK_USUARIOS });
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Prof. Diego')).toBeInTheDocument();
  });

  it('troca Técnico → Docente envia area_id null (e os outros campos do Técnico null)', async () => {
    createUser.mockResolvedValueOnce({
      message: 'Conta criada',
      data: { id: 11, nome: 'Prof. Ana', email: 'ana@serlabs.edu.br', perfil: 'DOCENTE' },
      tempPassword: 'senha-temp-123',
    });

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));
    expect(screen.getByRole('dialog', { name: 'Novo usuário' })).toBeInTheDocument();

    // Seleciona Técnico
    const perfilSelect = screen.getByRole('combobox', { name: 'Perfil de acesso' });
    fireEvent.change(perfilSelect, { target: { value: 'TECNICO' } });

    // Preenche campo de área e turno do Técnico
    const areaSelect = screen.getByRole('combobox', { name: 'Área de atuação' });
    fireEvent.change(areaSelect, { target: { value: '1' } });

    const turnoSelect = screen.getByRole('combobox', { name: 'Turno' });
    fireEvent.change(turnoSelect, { target: { value: 'MANHA' } });

    // Volta para Docente
    fireEvent.change(perfilSelect, { target: { value: 'DOCENTE' } });

    // Preenche nome e e-mail válidos
    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Prof. Ana Lima' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'ana@serlabs.edu.br' },
    });
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Prof. Ana Lima',
          email: 'ana@serlabs.edu.br',
          perfil: 'DOCENTE',
          area_id: null,
          turno: null,
          setor: null,
        }),
      );
    });
  });

  it('troca Técnico → Coordenação limpa área e turno', async () => {
    createUser.mockResolvedValueOnce({
      message: 'Conta criada',
      data: {
        id: 12,
        nome: 'Coord. Marina',
        email: 'marina@serlabs.edu.br',
        perfil: 'COORDENACAO',
      },
      tempPassword: 'senha-temp-456',
    });

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));

    // Seleciona Técnico e preenche área e turno
    const perfilSelect = screen.getByRole('combobox', { name: 'Perfil de acesso' });
    fireEvent.change(perfilSelect, { target: { value: 'TECNICO' } });

    const areaSelect = screen.getByRole('combobox', { name: 'Área de atuação' });
    fireEvent.change(areaSelect, { target: { value: '1' } });

    const turnoSelect = screen.getByRole('combobox', { name: 'Turno' });
    fireEvent.change(turnoSelect, { target: { value: 'TARDE' } });

    // Alterna para Coordenação
    fireEvent.change(perfilSelect, { target: { value: 'COORDENACAO' } });

    // Coordenação não tem campo de área (decisão da PO: área só para Técnico)
    expect(screen.queryByRole('combobox', { name: /Área de atuação/ })).not.toBeInTheDocument();

    // Preenche campos válidos para Coordenação
    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Coord. Marina' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'marina@serlabs.edu.br' },
    });
    fireEvent.change(screen.getByPlaceholderText('Setor (ex.: Acadêmico)'), {
      target: { value: 'Administrativo' },
    });
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Coord. Marina',
          email: 'marina@serlabs.edu.br',
          perfil: 'COORDENACAO',
          setor: 'Administrativo',
          area_id: null,
          turno: null,
          curso_vinculado: null,
        }),
      );
    });
  });

  it('nome com 1 letra e Técnico sem área não chamam createUser', async () => {
    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));

    // Nome com 1 letra
    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'valido@serlabs.edu.br' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    expect(screen.getByText('Informe seu nome completo.')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();

    // Corrige nome e seleciona Técnico sem área
    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Carlos Silva' },
    });
    const perfilSelect = screen.getByRole('combobox', { name: 'Perfil de acesso' });
    fireEvent.change(perfilSelect, { target: { value: 'TECNICO' } });

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    expect(screen.getByText('Selecione a área de atuação do técnico.')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('modal de edição mostra "Coordenação" usando PERFIL_LABEL', async () => {
    renderWidget();
    await screen.findByRole('table');

    const editCoordButtons = screen.getAllByRole('button', { name: 'Editar Coordenação Geral' });
    fireEvent.click(editCoordButtons[0]);

    const dialog = screen.getByRole('dialog', { name: 'Editar usuário' });
    expect(dialog).toBeInTheDocument();

    const perfilBadge = within(dialog).getByText('Coordenação', {
      selector: '.gestao-usuarios__chip--perfil',
    });
    expect(perfilBadge).toBeInTheDocument();
    expect(within(dialog).queryByText('COORDENACAO')).not.toBeInTheDocument();
  });

  it('erro de salvar aparece uma vez só (alerta no modal com foco, sem toast)', async () => {
    createUser.mockRejectedValueOnce(
      new ApiError('Já existe um usuário com este email ou matrícula', 409),
    );

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo usuário' }));

    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Novo Usuário' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'duplicado@serlabs.edu.br' },
    });
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: 'Criar usuário' }));

    const errorElements = await screen.findAllByText(
      'Já existe um usuário com este email ou matrícula',
    );
    expect(errorElements).toHaveLength(1);
    expect(document.activeElement).toBe(errorElements[0]);
  });

  it('após desativar com filtro PADRÃO (Ativos), o foco não cai no body e a lista não some', async () => {
    deactivateUser.mockImplementationOnce(async (id) => {
      listUsers.mockResolvedValueOnce({
        data: MOCK_USUARIOS.map((u) => (u.id === id ? { ...u, ativo: false } : u)),
      });
      return { message: 'Usuário desativado com sucesso' };
    });

    renderWidget();
    await screen.findByRole('table');

    // Mantém o filtro padrão "Ativos"
    const deactivateButtons = screen.getAllByRole('button', { name: 'Desativar Prof. Diego' });
    fireEvent.click(deactivateButtons[0]);

    const confirmModal = screen.getByRole('dialog', { name: 'Desativar usuário' });
    expect(confirmModal).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deactivateUser).toHaveBeenCalledWith(2);
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Desativar usuário' })).not.toBeInTheDocument();
      const table = screen.getByRole('table');
      expect(table).toBeInTheDocument();
      expect(screen.queryAllByText('Prof. Diego')).toHaveLength(0);
      expect(within(table).getByText('Carla Técnica')).toBeInTheDocument();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(
        screen.getByRole('region', { name: 'Lista de usuários' }),
      );
    });
  });

  it('desativação de usuário com aspas no nome não gera SyntaxError e mantém o foco no widget', async () => {
    deactivateUser.mockImplementationOnce(async (id) => {
      listUsers.mockResolvedValueOnce({
        data: MOCK_USUARIOS.map((u) => (u.id === id ? { ...u, ativo: false } : u)),
      });
      return { message: 'Usuário desativado com sucesso' };
    });

    renderWidget();
    await screen.findByRole('table');

    const deactivateBtn = screen.getAllByRole('button', {
      name: 'Desativar Ana "Aninha" Souza',
    });
    fireEvent.click(deactivateBtn[0]);

    const confirmModal = screen.getByRole('dialog', { name: 'Desativar usuário' });
    expect(confirmModal).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deactivateUser).toHaveBeenCalledWith(5);
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Desativar usuário' })).not.toBeInTheDocument();
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.queryAllByText('Ana "Aninha" Souza')).toHaveLength(0);
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(
        screen.getByRole('region', { name: 'Lista de usuários' }),
      );
    });
  });

  it('após desativar com filtro "Todos", foca o botão Editar da mesma linha que continua visível', async () => {
    deactivateUser.mockResolvedValueOnce({ message: 'Usuário desativado com sucesso' });

    renderWidget();
    await screen.findByRole('table');

    // Seleciona Todos na situação para que Diego permaneça na tabela e o botão Editar possa ser focado
    const situacaoGroup = screen.getByRole('radiogroup', { name: 'Filtrar por situação' });
    fireEvent.click(within(situacaoGroup).getByRole('radio', { name: 'Todos' }));

    const deactivateButtons = screen.getAllByRole('button', { name: 'Desativar Prof. Diego' });
    fireEvent.click(deactivateButtons[0]);

    const confirmModal = screen.getByRole('dialog', { name: 'Desativar usuário' });
    expect(confirmModal).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(deactivateUser).toHaveBeenCalledWith(2);
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Desativar usuário' })).not.toBeInTheDocument();
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(document.activeElement).not.toBe(document.body);
      expect(screen.getAllByRole('button', { name: 'Editar Prof. Diego' })[0]).toHaveFocus();
    });
  });

  it('impede que a Coordenação desative a própria conta e exibe botão Reativar em inativos não anonimizados', async () => {
    renderWidget();
    await screen.findByRole('table');

    const selfDeactivateButtons = screen.getAllByRole('button', {
      name: 'Você não pode desativar a própria conta',
    });
    expect(selfDeactivateButtons[0]).toBeDisabled();

    // Filtra por situação Todos para visualizar Marcos Inativo
    const situacaoGroup = screen.getByRole('radiogroup', { name: 'Filtrar por situação' });
    fireEvent.click(within(situacaoGroup).getByRole('radio', { name: 'Todos' }));

    // Botão Reativar para usuário inativo não anonimizado
    const reativarButtons = screen.getAllByRole('button', {
      name: 'Reativar Marcos Inativo',
    });
    expect(reativarButtons[0]).toBeEnabled();
  });

  it('reativa usuário inativo após confirmação no ConfirmDialog e exibe feedback', async () => {
    reactivateUser.mockResolvedValueOnce({
      message: 'Usuário reativado com sucesso',
      data: { ...MOCK_USUARIOS[3], ativo: true },
    });

    renderWidget();
    await screen.findByRole('table');

    const situacaoGroup = screen.getByRole('radiogroup', { name: 'Filtrar por situação' });
    fireEvent.click(within(situacaoGroup).getByRole('radio', { name: 'Inativos' }));

    const reativarBtn = screen.getAllByRole('button', { name: 'Reativar Marcos Inativo' })[0];
    fireEvent.click(reativarBtn);

    const dialog = screen.getByRole('dialog', { name: 'Reativar usuário' });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Reativar' }));

    await waitFor(() => {
      expect(reactivateUser).toHaveBeenCalledWith(4);
    });
    expect(await screen.findByText('Usuário reativado com sucesso!')).toBeInTheDocument();
  });

  it('não exibe botão Reativar para usuário anonimizado pela LGPD', async () => {
    listUsers.mockResolvedValueOnce({
      data: [
        ...MOCK_USUARIOS,
        {
          id: 6,
          nome: 'Usuário Anonimizado #6',
          email: 'anonimizado-6@anon.serlabs.local',
          matricula: null,
          perfil: 'DOCENTE',
          area_id: null,
          ativo: false,
          anonimizado: true,
        },
      ],
    });

    renderWidget();
    await screen.findByRole('table');

    const situacaoGroup = screen.getByRole('radiogroup', { name: 'Filtrar por situação' });
    fireEvent.click(within(situacaoGroup).getByRole('radio', { name: 'Inativos' }));

    expect(
      screen.queryByRole('button', { name: 'Reativar Usuário Anonimizado #6' }),
    ).not.toBeInTheDocument();
    const anonBtn = screen.getAllByRole('button', {
      name: 'Conta anonimizada pela LGPD: Usuário Anonimizado #6',
    })[0];
    expect(anonBtn).toBeDisabled();
    const editAnonBtn = screen.getAllByRole('button', {
      name: 'Conta anonimizada pela LGPD não pode ser editada: Usuário Anonimizado #6',
    })[0];
    expect(editAnonBtn).toBeDisabled();
  });

  it('editar o próprio e-mail atualiza a sessão salva no storage', async () => {
    const saveSessionSpy = jest.spyOn(sessionLib, 'saveSession');
    jest.spyOn(sessionLib, 'getUser').mockReturnValue({
      id: 1,
      nome: 'Coordenação Geral',
      email: 'coordenacao@serlabs.edu.br',
      perfil: 'COORDENACAO',
    });
    jest.spyOn(sessionLib, 'getToken').mockReturnValue('mock-jwt-token');

    updateUser.mockResolvedValueOnce({
      message: 'Atualizado',
      data: { id: 1, nome: 'Coordenação Nova', email: 'coord.nova@serlabs.edu.br' },
    });

    renderWidget();
    await screen.findByRole('table');

    const editCoordButtons = screen.getAllByRole('button', { name: 'Editar Coordenação Geral' });
    fireEvent.click(editCoordButtons[0]);

    fireEvent.change(screen.getByPlaceholderText('Nome completo'), {
      target: { value: 'Coordenação Nova' },
    });
    fireEvent.change(screen.getByPlaceholderText('E-mail institucional'), {
      target: { value: 'coord.nova@serlabs.edu.br' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledWith(1, {
        nome: 'Coordenação Nova',
        email: 'coord.nova@serlabs.edu.br',
        perfil: 'COORDENACAO',
        matricula: 'COORD-001',
        curso_vinculado: null,
        setor: 'Coordenação Acadêmica',
        turno: null,
      });
      expect(saveSessionSpy).toHaveBeenCalledWith({
        token: 'mock-jwt-token',
        user: expect.objectContaining({
          id: 1,
          nome: 'Coordenação Nova',
          email: 'coord.nova@serlabs.edu.br',
        }),
      });
    });
  });
});

describe('GestaoUsuarios: edição completa (issue #30)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listUsers.mockResolvedValue({ data: MOCK_USUARIOS });
    getAreas.mockResolvedValue(AREAS);
    jest.spyOn(sessionLib, 'getUser').mockReturnValue({ id: 1, perfil: 'COORDENACAO' });
  });

  async function abrirEdicao(nome) {
    renderWidget();
    await screen.findByRole('table');
    fireEvent.click(screen.getAllByRole('button', { name: `Editar ${nome}` })[0]);
    return screen.getByRole('dialog', { name: 'Editar usuário' });
  }

  it('abre a edição com os dados do perfil preenchidos', async () => {
    const dialog = await abrirEdicao('Prof. Diego');

    expect(within(dialog).getByRole('combobox', { name: 'Perfil de acesso' })).toHaveValue(
      'DOCENTE',
    );
    expect(within(dialog).getByPlaceholderText('Matrícula (opcional)')).toHaveValue('DOC-002');
    expect(within(dialog).getByPlaceholderText('Curso vinculado (ex.: Engenharia)')).toHaveValue(
      'Engenharia de Software',
    );
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('muda um Docente para Técnico enviando turno e área', async () => {
    updateUser.mockResolvedValueOnce({ data: { id: 2 } });
    const dialog = await abrirEdicao('Prof. Diego');

    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Perfil de acesso' }), {
      target: { value: 'TECNICO' },
    });
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Turno' }), {
      target: { value: 'NOITE' },
    });
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Área de atuação' }), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(updateUser).toHaveBeenCalledWith(2, {
        nome: 'Prof. Diego',
        email: 'docente@serlabs.edu.br',
        perfil: 'TECNICO',
        matricula: 'DOC-002',
        curso_vinculado: null,
        setor: null,
        turno: 'NOITE',
        area_id: 2,
      }),
    );
  });

  it('exige a área ao mudar para Técnico', async () => {
    const dialog = await abrirEdicao('Prof. Diego');

    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Perfil de acesso' }), {
      target: { value: 'TECNICO' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(
      await within(dialog).findByText('Selecione a área de atuação do técnico.'),
    ).toBeInTheDocument();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('trava o perfil na própria conta e explica o motivo', async () => {
    const dialog = await abrirEdicao('Coordenação Geral');

    const perfil = within(dialog).getByRole('combobox', { name: 'Perfil de acesso' });
    expect(perfil).toBeDisabled();
    expect(perfil).toHaveAccessibleDescription(/não pode alterar o seu próprio perfil/i);
  });

  it('mostra no modal o conflito do backend (Docente com turmas)', async () => {
    updateUser.mockRejectedValueOnce(
      new ApiError(
        'O docente ainda tem 1 turma(s) ativa(s) e 0 reserva(s) futura(s) nesta unidade. Transfira ou cancele antes de mudar o perfil.',
        409,
      ),
    );
    const dialog = await abrirEdicao('Prof. Diego');

    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Perfil de acesso' }), {
      target: { value: 'COORDENACAO' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    const alerta = await within(dialog).findByRole('alert');
    expect(alerta).toHaveTextContent(/1 turma\(s\) ativa\(s\)/);
    expect(alerta).toHaveFocus();
  });
});

describe('SenhaTemporariaModal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('timer da senha limpo ao desmontar', async () => {
    const clearTimeoutSpy = jest.spyOn(window, 'clearTimeout');

    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn().mockResolvedValue(),
      },
    });

    const { unmount } = render(
      <ToastProvider>
        <SenhaTemporariaModal
          open={true}
          onClose={jest.fn()}
          tempPassword="senha-temporaria-123"
          email="teste@serlabs.edu.br"
        />
      </ToastProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copiar senha' }));
    });

    const timersBefore = jest.getTimerCount();
    expect(timersBefore).toBeGreaterThan(0);

    unmount();

    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(jest.getTimerCount()).toBeLessThan(timersBefore);

    // Drena qualquer timer residual do ambiente React 19
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('ImportarUsuariosModal em GestaoUsuarios', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAreas.mockResolvedValue(AREAS);
    listUsers.mockResolvedValue({ data: MOCK_USUARIOS });
  });

  it('abre o modal de importação CSV, envia arquivo e exibe resumo de criados e erros', async () => {
    importUsersCsv.mockResolvedValue({
      criados: 2,
      erros: [{ linha: 4, motivo: 'E-mail ou matrícula já cadastrado' }],
    });

    renderWidget();
    await screen.findAllByText('Coordenação Geral');

    fireEvent.click(screen.getByRole('button', { name: 'Importar CSV' }));
    const dialog = await screen.findByRole('dialog', { name: 'Importar usuários via CSV' });

    const fileInput = within(dialog).getByLabelText('Arquivo CSV');
    const csvFile = new File(['nome,email,perfil\nAna,ana@serlabs.edu.br,DOCENTE'], 'users.csv', {
      type: 'text/csv',
    });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Importar' }));

    await waitFor(() => {
      expect(importUsersCsv).toHaveBeenCalledWith(csvFile);
    });

    expect(await within(dialog).findByText(/usuário\(s\) criado\(s\)/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Linha 4:/)).toBeInTheDocument();
    expect(within(dialog).getByText(/E-mail ou matrícula já cadastrado/)).toBeInTheDocument();
  });
});
