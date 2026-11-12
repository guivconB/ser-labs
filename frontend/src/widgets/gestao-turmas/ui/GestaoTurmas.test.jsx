import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  createTurma,
  deactivateTurma,
  listTurmas,
  reativarTurma,
  updateTurma,
} from '@/entities/turma';
import { listUsers } from '@/entities/user';
import { ToastProvider } from '@/shared/ui/Toast';
import { GestaoTurmas } from './GestaoTurmas.jsx';

jest.mock('@/entities/turma', () => ({
  ...jest.requireActual('@/entities/turma'),
  listTurmas: jest.fn(),
  createTurma: jest.fn(),
  updateTurma: jest.fn(),
  deactivateTurma: jest.fn(),
  reativarTurma: jest.fn(),
}));

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  listUsers: jest.fn(),
}));

const MOCK_DOCENTES = [
  { id: 2, nome: 'Prof. Diego', email: 'docente@serlabs.edu.br', perfil: 'DOCENTE', ativo: true },
  { id: 4, nome: 'Profª. Maria', email: 'maria@serlabs.edu.br', perfil: 'DOCENTE', ativo: true },
  {
    id: 5,
    nome: 'Prof. Inativo',
    email: 'inativo@serlabs.edu.br',
    perfil: 'DOCENTE',
    ativo: false,
  },
  { id: 1, nome: 'Coordenação', email: 'coord@serlabs.edu.br', perfil: 'COORDENACAO', ativo: true },
];

const MOCK_TURMAS_LISTA = [
  {
    id: 1,
    docente_id: 2,
    curso: 'Farmácia',
    disciplina: 'Farmacotécnica',
    periodo: '6º',
    codigo: 'FAR060NNA',
    turma: 'FAR060NNA',
    qtd_alunos: 30,
    lider: 'Ana Paula Souza',
    turno: 'NOITE',
    modalidade: 'PRESENCIAL',
    horario_inicio: '18:30',
    horario_fim: '20:10',
    dias_semana: ['SEG'],
    ativa: true,
  },
  {
    id: 2,
    docente_id: 2,
    curso: 'Enfermagem',
    disciplina: 'Semiologia e Semiotécnica',
    periodo: '3º',
    codigo: 'ENF030TNA',
    turma: 'ENF030TNA',
    qtd_alunos: 35,
    lider: 'Mariana Santos',
    turno: 'TARDE',
    modalidade: 'PRESENCIAL',
    horario_inicio: '13:00',
    horario_fim: '15:40',
    dias_semana: ['SEX'],
    ativa: true,
  },
  {
    id: 3,
    docente_id: 4,
    curso: 'Ciência da Computação',
    disciplina: 'Banco de Dados',
    periodo: '4º',
    codigo: 'CC040NNA',
    turma: 'CC040NNA',
    qtd_alunos: 45,
    lider: 'Carlos Silva',
    turno: 'NOITE',
    modalidade: 'PRESENCIAL',
    horario_inicio: '18:30',
    horario_fim: '20:10',
    dias_semana: ['QUA'],
    ativa: true,
  },
  {
    id: 7,
    docente_id: 2,
    curso: 'Farmácia',
    disciplina: 'Bromatologia',
    periodo: '7º',
    codigo: 'FAR070INA',
    turma: 'FAR070INA',
    qtd_alunos: 28,
    lider: 'Camila Duarte',
    turno: 'NOITE',
    modalidade: 'PRESENCIAL',
    horario_inicio: '18:30',
    horario_fim: '20:10',
    dias_semana: ['QUI'],
    ativa: false,
  },
];

function renderWidget() {
  return render(
    <ToastProvider>
      <GestaoTurmas />
    </ToastProvider>,
  );
}

describe('GestaoTurmas Widget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listUsers.mockResolvedValue(MOCK_DOCENTES);
    listTurmas.mockResolvedValue([...MOCK_TURMAS_LISTA]);
  });

  it('renderiza a lista de turmas na tabela com colunas, nome do docente e contador', async () => {
    renderWidget();

    expect(await screen.findByRole('table')).toBeInTheDocument();
    const table = screen.getByRole('table');

    // Contador de resultados (padrão são as ativas: 3 turmas)
    expect(screen.getByText('3 turmas encontradas')).toBeInTheDocument();

    // Verifica células da tabela
    expect(within(table).getByText('FAR060NNA')).toBeInTheDocument();
    expect(within(table).getByText('ENF030TNA')).toBeInTheDocument();
    expect(within(table).getByText('CC040NNA')).toBeInTheDocument();

    // Nome dos docentes resolvidos a partir de listUsers()
    expect(within(table).getAllByText('Prof. Diego').length).toBeGreaterThan(0);
    expect(within(table).getByText('Profª. Maria')).toBeInTheDocument();

    // Inativa não deve aparecer no filtro padrão "Ativas"
    expect(within(table).queryByText('FAR070INA')).not.toBeInTheDocument();
  });

  it('permite buscar turmas por curso, disciplina, código ou líder', async () => {
    renderWidget();
    await screen.findByRole('table');

    const buscaInput = screen.getByPlaceholderText(/Buscar por curso, disciplina/i);
    const table = screen.getByRole('table');

    // Busca por disciplina
    fireEvent.change(buscaInput, { target: { value: 'Banco de Dados' } });
    expect(within(table).getByText('CC040NNA')).toBeInTheDocument();
    expect(within(table).queryByText('FAR060NNA')).not.toBeInTheDocument();
    expect(screen.getByText('1 turma encontrada')).toBeInTheDocument();

    // Busca por líder
    fireEvent.change(buscaInput, { target: { value: 'Mariana' } });
    expect(within(table).getByText('ENF030TNA')).toBeInTheDocument();
    expect(within(table).queryByText('CC040NNA')).not.toBeInTheDocument();

    // Busca por código
    fireEvent.change(buscaInput, { target: { value: 'far060' } });
    expect(within(table).getByText('FAR060NNA')).toBeInTheDocument();
    expect(within(table).queryByText('ENF030TNA')).not.toBeInTheDocument();
  });

  it('permite filtrar por turno e por situação (exibindo badge "Inativa")', async () => {
    renderWidget();
    await screen.findByRole('table');

    // Filtra por turno "Tarde"
    const radioTarde = screen.getByRole('radio', { name: 'Tarde' });
    fireEvent.click(radioTarde);

    const table = screen.getByRole('table');
    expect(within(table).getByText('ENF030TNA')).toBeInTheDocument();
    expect(within(table).queryByText('FAR060NNA')).not.toBeInTheDocument();
    expect(screen.getByText('1 turma encontrada')).toBeInTheDocument();

    // Volta turno para "Todos"
    fireEvent.click(screen.getByRole('radio', { name: 'Todos' }));

    // Filtra por situação "Inativas"
    fireEvent.click(screen.getByRole('radio', { name: 'Inativas' }));
    expect(within(table).getByText('FAR070INA')).toBeInTheDocument();
    expect(within(table).queryByText('FAR060NNA')).not.toBeInTheDocument();
    expect(screen.getByText('1 turma encontrada')).toBeInTheDocument();

    // Badge "Inativa" visível
    const badgesInativas = screen.getAllByText('Inativa');
    expect(badgesInativas.length).toBeGreaterThan(0);

    // Filtra por situação "Todas"
    fireEvent.click(screen.getByRole('radio', { name: 'Todas' }));
    expect(within(table).getByText('FAR060NNA')).toBeInTheDocument();
    expect(within(table).getByText('FAR070INA')).toBeInTheDocument();
    expect(screen.getByText('4 turmas encontradas')).toBeInTheDocument();
  });

  it('se a lista de docentes falhar, as turmas continuam aparecendo como "Docente #id"', async () => {
    listUsers.mockRejectedValue(new Error('Erro ao carregar usuários'));
    renderWidget();

    await screen.findByRole('table');
    const table = screen.getByRole('table');

    expect(within(table).getByText('FAR060NNA')).toBeInTheDocument();
    expect(within(table).getAllByText('Docente #2').length).toBeGreaterThan(0);
    expect(within(table).getByText('Docente #4')).toBeInTheDocument();
  });

  it('exibe ErrorState e botão de tentar de novo quando a requisição de turmas falha', async () => {
    listTurmas.mockRejectedValueOnce(new Error('Falha no banco de dados'));
    renderWidget();

    expect(await screen.findByText('Erro ao carregar turmas')).toBeInTheDocument();
    expect(screen.getByText('Falha no banco de dados')).toBeInTheDocument();

    // Clica em Tentar de novo
    listTurmas.mockResolvedValueOnce([...MOCK_TURMAS_LISTA]);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('exibe EmptyState quando não há nenhuma turma cadastrada', async () => {
    listTurmas.mockResolvedValueOnce([]);
    renderWidget();

    expect(await screen.findByText('Nenhuma turma cadastrada')).toBeInTheDocument();
  });

  it('abre o modal de nova turma e valida campos obrigatórios com foco no primeiro erro', async () => {
    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Nova turma' }));
    expect(await screen.findByRole('heading', { name: 'Nova turma' })).toBeInTheDocument();

    // Tenta submeter form vazio
    fireEvent.click(screen.getByRole('button', { name: 'Criar turma' }));

    // Valida mensagens de erro
    expect(await screen.findByText('Informe o curso.')).toBeInTheDocument();
    expect(createTurma).not.toHaveBeenCalled();

    // Foco deve estar no primeiro campo com erro (turma-curso)
    expect(document.activeElement).toHaveAttribute('id', 'turma-curso');
  });

  it('cria uma nova turma com sucesso chamando createTurma', async () => {
    createTurma.mockResolvedValue({
      id: 10,
      curso: 'Nutrição',
      disciplina: 'Dietética',
      periodo: '4º',
      codigo: 'NUT040MNA',
      turma: 'NUT040MNA',
      qtd_alunos: 30,
      turno: 'MANHA',
      modalidade: 'PRESENCIAL',
      horario_inicio: '08:00',
      horario_fim: '10:00',
      dias_semana: ['SEG'],
      docente_id: 2,
      ativa: true,
    });

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Nova turma' }));
    await screen.findByRole('heading', { name: 'Nova turma' });

    // Preenche campos
    fireEvent.change(screen.getByLabelText(/Curso \*/), { target: { value: 'Nutrição' } });
    fireEvent.change(screen.getByLabelText(/Disciplina \*/), { target: { value: 'Dietética' } });
    fireEvent.change(screen.getByLabelText(/Código da turma/), { target: { value: 'NUT040MNA' } });
    fireEvent.change(screen.getByLabelText(/Período/), { target: { value: '4º' } });
    fireEvent.change(screen.getByLabelText(/Turno \*/), { target: { value: 'MANHA' } });
    fireEvent.change(screen.getByLabelText(/Modalidade \*/), { target: { value: 'PRESENCIAL' } });
    fireEvent.change(screen.getByLabelText(/Quantidade de alunos \*/), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/Docente responsável \*/), { target: { value: '2' } });

    // Marca um dia da semana (Segunda-feira)
    fireEvent.click(screen.getByLabelText('Segunda-feira'));

    // Configura horário através do TimeRangePicker
    const horarioBtn = screen.getByRole('button', { name: /horário/i });
    fireEvent.click(horarioBtn);
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '08' }));
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));

    // Submete
    fireEvent.click(screen.getByRole('button', { name: 'Criar turma' }));

    await waitFor(() => {
      expect(createTurma).toHaveBeenCalledWith(
        expect.objectContaining({
          curso: 'Nutrição',
          disciplina: 'Dietética',
          codigo: 'NUT040MNA',
          periodo: '4º',
          turno: 'MANHA',
          modalidade: 'PRESENCIAL',
          qtd_alunos: 30,
          docente_id: 2,
          dias_semana: ['SEG'],
          horario_inicio: '08:00',
          horario_fim: expect.stringMatching(/^10:\d{2}$/),
        }),
      );
    });
  });

  it('avisa no modal se já existir a mesma combinação de Docente + Código + Disciplina', async () => {
    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Nova turma' }));
    await screen.findByRole('heading', { name: 'Nova turma' });

    // Preenche com a mesma combinação da turma 1: docente 2, FAR060NNA, Farmacotécnica
    fireEvent.change(screen.getByLabelText(/Curso \*/), { target: { value: 'Farmácia' } });
    fireEvent.change(screen.getByLabelText(/Disciplina \*/), {
      target: { value: 'Farmacotécnica' },
    });
    fireEvent.change(screen.getByLabelText(/Código da turma/), { target: { value: 'far060nna' } });
    fireEvent.change(screen.getByLabelText(/Período/), { target: { value: '6º' } });
    fireEvent.change(screen.getByLabelText(/Turno \*/), { target: { value: 'NOITE' } });
    fireEvent.change(screen.getByLabelText(/Modalidade \*/), { target: { value: 'PRESENCIAL' } });
    fireEvent.change(screen.getByLabelText(/Quantidade de alunos \*/), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/Docente responsável \*/), { target: { value: '2' } });
    fireEvent.click(screen.getByLabelText('Segunda-feira'));

    const horarioBtn = screen.getByRole('button', { name: /horário/i });
    fireEvent.click(horarioBtn);
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '18' }));
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '20' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));

    fireEvent.click(screen.getByRole('button', { name: 'Criar turma' }));

    expect(
      await screen.findByText(
        /Já existe uma turma cadastrada com este docente, código e disciplina/i,
      ),
    ).toBeInTheDocument();
    expect(createTurma).not.toHaveBeenCalled();
  });

  it('abre modal para editar turma com dados preenchidos e permite salvar alterações', async () => {
    updateTurma.mockResolvedValue({
      id: 1,
      curso: 'Farmácia Clínica',
      disciplina: 'Farmacotécnica',
      periodo: '6º',
      codigo: 'FAR060NNA',
      turma: 'FAR060NNA',
      qtd_alunos: 32,
      turno: 'NOITE',
      modalidade: 'PRESENCIAL',
      horario_inicio: '18:30',
      horario_fim: '20:10',
      dias_semana: ['SEG'],
      docente_id: 2,
      ativa: true,
    });

    renderWidget();
    await screen.findByRole('table');

    // Clica em Editar da turma FAR060NNA
    const editBtns = screen.getAllByRole('button', { name: /Editar turma FAR060NNA/i });
    fireEvent.click(editBtns[0]);

    expect(await screen.findByRole('heading', { name: 'Editar turma' })).toBeInTheDocument();

    // Altera a quantidade de alunos
    const qtdInput = screen.getByLabelText(/Quantidade de alunos \*/);
    expect(qtdInput).toHaveValue(30);
    fireEvent.change(qtdInput, { target: { value: '32' } });

    // Switch de turma ativa visível na edição
    expect(screen.getByRole('switch', { name: /Turma ativa/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(updateTurma).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          qtd_alunos: 32,
        }),
      );
    });
  });

  it('desativa uma turma através do ConfirmDialog e atualiza a listagem', async () => {
    deactivateTurma.mockResolvedValue({ message: 'Turma removida com sucesso' });

    renderWidget();
    await screen.findByRole('table');

    const desativarBtns = screen.getAllByRole('button', { name: /Desativar turma FAR060NNA/i });
    fireEvent.click(desativarBtns[0]);

    // Dialog de confirmação
    expect(await screen.findByRole('heading', { name: 'Desativar turma' })).toBeInTheDocument();
    expect(
      screen.getByText(/Tem certeza que deseja desativar a turma "FAR060NNA"/i),
    ).toBeInTheDocument();

    // Confirma
    const confirmBtn = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(deactivateTurma).toHaveBeenCalledWith(1);
    });
  });

  it('reativa uma turma inativa chamando reativarTurma', async () => {
    reativarTurma.mockResolvedValue({
      id: 7,
      codigo: 'FAR070INA',
      turma: 'FAR070INA',
      ativa: true,
    });

    renderWidget();
    await screen.findByRole('table');

    // Muda para o filtro de Inativas
    fireEvent.click(screen.getByRole('radio', { name: 'Inativas' }));
    const table = screen.getByRole('table');
    expect(within(table).getByText('FAR070INA')).toBeInTheDocument();

    const reativarBtns = screen.getAllByRole('button', { name: /Reativar turma FAR070INA/i });
    fireEvent.click(reativarBtns[0]);

    await waitFor(() => {
      expect(reativarTurma).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ codigo: 'FAR070INA' }),
      );
    });
  });

  it('trata erro 404 ao desativar recarregando a lista e exibindo mensagem amigável', async () => {
    deactivateTurma.mockRejectedValue({ status: 404, message: 'Turma não encontrada' });

    renderWidget();
    await screen.findByRole('table');

    const desativarBtns = screen.getAllByRole('button', { name: /Desativar turma FAR060NNA/i });
    fireEvent.click(desativarBtns[0]);

    const confirmBtn = screen.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByText('Turma não encontrada. A lista foi atualizada.')).toBeInTheDocument();
    });
  });

  it('exibe erro 400 do backend no alerta do modal quando o salvamento falha', async () => {
    createTurma.mockRejectedValue(new Error('docente_id deve corresponder a um Docente existente'));

    renderWidget();
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: '+ Nova turma' }));
    await screen.findByRole('heading', { name: 'Nova turma' });

    fireEvent.change(screen.getByLabelText(/Curso \*/), { target: { value: 'Nutrição' } });
    fireEvent.change(screen.getByLabelText(/Disciplina \*/), { target: { value: 'Dietética' } });
    fireEvent.change(screen.getByLabelText(/Código da turma/), { target: { value: 'NUT010' } });
    fireEvent.change(screen.getByLabelText(/Período/), { target: { value: '1º' } });
    fireEvent.change(screen.getByLabelText(/Turno \*/), { target: { value: 'MANHA' } });
    fireEvent.change(screen.getByLabelText(/Modalidade \*/), { target: { value: 'PRESENCIAL' } });
    fireEvent.change(screen.getByLabelText(/Quantidade de alunos \*/), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/Docente responsável \*/), { target: { value: '2' } });
    fireEvent.click(screen.getByLabelText('Segunda-feira'));

    const horarioBtn = screen.getByRole('button', { name: /horário/i });
    fireEvent.click(horarioBtn);
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '08' }));
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));

    fireEvent.click(screen.getByRole('button', { name: 'Criar turma' }));

    const errosMsg = await screen.findAllByText(
      'docente_id deve corresponder a um Docente existente',
    );
    expect(errosMsg.length).toBeGreaterThan(0);
  });
});
