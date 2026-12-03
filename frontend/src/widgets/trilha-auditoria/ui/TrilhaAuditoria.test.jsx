import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getAuditoria } from '@/entities/auditoria';
import { PERFIS, listUsers, useSession } from '@/entities/user';
import { TrilhaAuditoria } from './TrilhaAuditoria.jsx';

jest.mock('@/entities/auditoria', () => ({
  ...jest.requireActual('@/entities/auditoria'),
  getAuditoria: jest.fn(),
}));

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  useSession: jest.fn(),
  listUsers: jest.fn(),
}));

const LOG_EXEMPLO = {
  id: 1,
  unidade_id: 1,
  unidade_codigo: 'AJU',
  unidade_nome: 'Unidade Aracaju',
  usuario_id: 1,
  usuario_nome: 'Coordenação Geral',
  acao: 'UPDATE_USER',
  entidade: 'usuarios',
  entidade_id: 15,
  detalhes: { campos_alterados: ['nome'] },
  criado_em: '2026-12-03T15:30:00.000Z',
};

describe('TrilhaAuditoria (#37)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    useSession.mockReturnValue({
      user: {
        id: 1,
        nome: 'Coordenação Geral',
        perfil: PERFIS.COORDENACAO,
        unidade_id: 1,
        unidade: { id: 1, codigo: 'AJU', nome: 'Unidade Aracaju', timezone: 'America/Maceio' },
      },
    });
    listUsers.mockRejectedValue(new Error('sem lista'));
  });

  it('exibe estado de carregamento e depois a tabela formatada no fuso da unidade', async () => {
    let resolver;
    getAuditoria.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );

    render(<TrilhaAuditoria />);

    expect(screen.getByRole('status')).toHaveTextContent(/Carregando trilha de auditoria/i);

    resolver({
      data: [
        LOG_EXEMPLO,
        {
          ...LOG_EXEMPLO,
          id: 2,
          usuario_id: 9,
          usuario_nome: 'Usuário anonimizado',
          acao: 'CANCEL_RESERVATION',
          entidade: 'reservas',
          entidade_id: 40,
          detalhes: { perfil_autor: 'DOCENTE' },
        },
      ],
      pagination: { page: 1, limit: 20, total: 2, total_pages: 1 },
    });

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Coordenação Geral')).toBeInTheDocument();
    expect(screen.getByText('Usuários #15')).toBeInTheDocument();
    expect(screen.getByText('Campos: Nome')).toBeInTheDocument();
    expect(screen.getByText('Usuário anonimizado')).toBeInTheDocument();
    expect(screen.getByText('Reserva cancelada', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getAllByText(/03\/12\/2026.*12:30/)[0]).toBeInTheDocument();

    // Cabeçalhos acessíveis com scope="col"
    const headers = screen.getAllByRole('columnheader');
    for (const th of headers) {
      expect(th).toHaveAttribute('scope', 'col');
    }
    expect(screen.queryByRole('columnheader', { name: 'Unidade' })).not.toBeInTheDocument();
  });

  it('exibe coluna Unidade quando o usuário é ADMIN', async () => {
    useSession.mockReturnValue({
      user: {
        id: 99,
        nome: 'Admin Global',
        perfil: PERFIS.ADMIN,
        unidade_id: 2,
        unidade: { id: 2, codigo: 'MAO', nome: 'Unidade Manaus', timezone: 'America/Manaus' },
      },
    });
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });

    render(<TrilhaAuditoria />);

    expect(await screen.findByRole('columnheader', { name: 'Unidade' })).toBeInTheDocument();
    expect(screen.getByText('AJU · Unidade Aracaju')).toBeInTheDocument();
    expect(screen.getByText(/03\/12\/2026.*11:30/)).toBeInTheDocument();
  });

  it('aplica filtros, valida período invertido, limpa filtros e navega na paginação', async () => {
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 25, total_pages: 2 },
    });

    render(<TrilhaAuditoria />);
    await screen.findByRole('table');

    // Período invertido mostra alerta sem chamar API
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/não pode ser maior/i);
    expect(getAuditoria).toHaveBeenCalledTimes(1);

    // Filtros válidos
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-03' } });
    fireEvent.change(screen.getByLabelText('Ação'), { target: { value: 'UPDATE_USER' } });
    fireEvent.change(screen.getByLabelText('Entidade'), { target: { value: 'usuarios' } });
    fireEvent.change(screen.getByLabelText('ID do autor'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));

    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith({
        de: '2026-12-01',
        ate: '2026-12-03',
        acao: 'UPDATE_USER',
        entidade: 'usuarios',
        usuario_id: '1',
        page: 1,
        limit: 20,
      });
    });

    // Paginação
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    });

    // Limpar filtros
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith({
        de: '',
        ate: '',
        acao: '',
        entidade: '',
        usuario_id: '',
        page: 1,
        limit: 20,
      });
    });
  });

  it('filtra pelo autor escolhido na lista de usuários da unidade', async () => {
    listUsers.mockResolvedValue({
      data: [
        { id: 7, nome: 'Zélia Docente', perfil: PERFIS.DOCENTE },
        { id: 3, nome: 'Ana Técnica', perfil: PERFIS.TECNICO },
      ],
    });
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });

    render(<TrilhaAuditoria />);
    const select = await screen.findByRole('combobox', { name: 'Autor' });
    const opcoes = Array.from(select.querySelectorAll('option')).map((o) => o.textContent);
    expect(opcoes).toEqual([
      'Todos os autores',
      'Ana Técnica (Técnico de Laboratório)',
      'Zélia Docente (Docente)',
    ]);

    fireEvent.change(select, { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ usuario_id: '7' }));
    });
  });

  it('volta para a página 1 ao trocar a unidade ativa', async () => {
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 25, total_pages: 2 },
    });

    const { rerender } = render(<TrilhaAuditoria />);
    fireEvent.click(await screen.findByRole('button', { name: 'Próxima' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    });

    useSession.mockReturnValue({
      user: {
        id: 1,
        nome: 'Coordenação Geral',
        perfil: PERFIS.COORDENACAO,
        unidade_id: 2,
        unidade: { id: 2, codigo: 'REC', nome: 'Unidade Recife', timezone: 'America/Recife' },
      },
    });
    rerender(<TrilhaAuditoria />);

    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
    });
  });

  it('exibe estado vazio e estado de erro com tentar novamente', async () => {
    getAuditoria.mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 0 },
    });

    const { unmount } = render(<TrilhaAuditoria />);
    expect(await screen.findByText(/Nenhum registro de auditoria encontrado/i)).toBeInTheDocument();
    unmount();

    getAuditoria.mockRejectedValueOnce(new Error('Erro 500 ao consultar auditoria'));
    render(<TrilhaAuditoria />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Erro 500 ao consultar auditoria/i);

    getAuditoria.mockResolvedValueOnce({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Coordenação Geral')).toBeInTheDocument();
  });
});
