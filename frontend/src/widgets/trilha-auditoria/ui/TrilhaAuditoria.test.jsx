import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { exportarAuditoriaCsv, getAuditoria } from '@/entities/auditoria';
import { PERFIS, listUsers, useSession } from '@/entities/user';
import { ToastProvider } from '@/shared/ui/Toast';
import { TrilhaAuditoria } from './TrilhaAuditoria.jsx';

jest.mock('@/entities/auditoria', () => ({
  ...jest.requireActual('@/entities/auditoria'),
  getAuditoria: jest.fn(),
  exportarAuditoriaCsv: jest.fn(),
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
  unidade_timezone: 'America/Maceio',
  usuario_id: 1,
  usuario_nome: 'Coordenação Geral',
  usuario_perfil: 'COORDENACAO',
  acao: 'UPDATE_USER',
  resultado: 'SUCESSO',
  entidade: 'usuarios',
  entidade_id: 15,
  entidade_codigo: null,
  detalhes: { campos_alterados: ['nome'] },
  criado_em: '2026-12-03T15:30:00.000Z',
  criado_em_local: '03/12/2026 12:30',
};

function renderWidget() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <TrilhaAuditoria />
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('TrilhaAuditoria / Histórico de atividades (#37 e #40)', () => {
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

  it('bloqueia acesso e não consulta a API para perfis sem permissão VER_AUDITORIA', () => {
    useSession.mockReturnValue({
      user: { id: 3, nome: 'Docente', perfil: PERFIS.DOCENTE, unidade_id: 1 },
    });

    renderWidget();

    expect(screen.getByText(/Sem permissão para consultar o histórico/i)).toBeInTheDocument();
    expect(getAuditoria).not.toHaveBeenCalled();
  });

  it('exibe carregamento e depois tabela DataTable com perfil, resultado, código de reserva e link de laboratório', async () => {
    let resolver;
    getAuditoria.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );

    renderWidget();

    expect(screen.getByText(/Carregando histórico de atividades/i)).toBeInTheDocument();

    resolver({
      data: [
        LOG_EXEMPLO,
        {
          ...LOG_EXEMPLO,
          id: 2,
          usuario_id: 9,
          usuario_nome: 'Usuário anonimizado',
          usuario_perfil: 'DOCENTE',
          acao: 'CANCEL_RESERVATION',
          resultado: 'SUCESSO',
          entidade: 'reservas',
          entidade_id: 40,
          entidade_codigo: 'SAU-2026-00042',
          detalhes: { perfil_autor: 'DOCENTE' },
        },
        {
          ...LOG_EXEMPLO,
          id: 3,
          usuario_id: 5,
          usuario_nome: 'Técnico Lab',
          usuario_perfil: 'TECNICO',
          acao: 'UPDATE_LABORATORIO',
          resultado: 'FALHA',
          entidade: 'laboratorios',
          entidade_id: 7,
          detalhes: { motivo: 'SENHA_INCORRETA' },
        },
      ],
      pagination: { page: 1, limit: 20, total: 3, total_pages: 1 },
    });

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Ver linha do tempo de Coordenação Geral/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Usuários #15')).toBeInTheDocument();
    expect(screen.getByText('Campos: Nome')).toBeInTheDocument();
    expect(screen.getByText('Usuário anonimizado')).toBeInTheDocument();
    expect(screen.getByText('Reservas · SAU-2026-00042')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Laboratórios #7' })).toHaveAttribute(
      'href',
      '/painel/tecnico/laboratorios/7',
    );
    expect(screen.getAllByText('Sucesso').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Falha').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/03\/12\/2026 12:30/)[0]).toBeInTheDocument();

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
      data: [{ ...LOG_EXEMPLO, criado_em_local: null, unidade_timezone: 'America/Manaus' }],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });

    renderWidget();

    expect(await screen.findByRole('columnheader', { name: 'Unidade' })).toBeInTheDocument();
    expect(screen.getByText('AJU · Unidade Aracaju')).toBeInTheDocument();
    expect(screen.getByText(/03\/12\/2026.*11:30/)).toBeInTheDocument();
  });

  it('aplica filtros (incluindo resultado), valida período invertido, limpa filtros e pagina', async () => {
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 25, total_pages: 2 },
    });

    renderWidget();
    await screen.findByRole('table');

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/não pode ser maior/i);
    expect(getAuditoria).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-03' } });
    fireEvent.change(screen.getByLabelText('Ação'), { target: { value: 'LOGIN_FAILED' } });
    fireEvent.change(screen.getByLabelText('Entidade'), { target: { value: 'autenticacao' } });
    fireEvent.change(screen.getByLabelText('Resultado'), { target: { value: 'FALHA' } });
    fireEvent.change(screen.getByLabelText('ID do autor'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }));

    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith({
        de: '2026-12-01',
        ate: '2026-12-03',
        acao: 'LOGIN_FAILED',
        entidade: 'autenticacao',
        resultado: 'FALHA',
        usuario_id: '1',
        page: 1,
        limit: 20,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    });

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith({
        de: '',
        ate: '',
        acao: '',
        entidade: '',
        resultado: '',
        usuario_id: '',
        page: 1,
        limit: 20,
      });
    });
  });

  it('abre visão por usuário agrupada por dia ao clicar no nome e permite voltar à visão geral', async () => {
    getAuditoria
      .mockResolvedValueOnce({
        data: [LOG_EXEMPLO],
        pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
      })
      .mockResolvedValueOnce({
        data: [
          LOG_EXEMPLO,
          {
            ...LOG_EXEMPLO,
            id: 2,
            acao: 'LOGIN_SUCCESS',
            entidade: 'autenticacao',
            entidade_id: 1,
            detalhes: null,
            criado_em: '2026-12-02T14:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 20, total: 2, total_pages: 1 },
      })
      .mockResolvedValueOnce({
        data: [LOG_EXEMPLO],
        pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
      });

    renderWidget();
    const autorBtn = await screen.findByRole('button', {
      name: /Ver linha do tempo de Coordenação Geral/i,
    });
    fireEvent.click(autorBtn);

    expect(
      await screen.findByRole('heading', { name: /Linha do tempo de Coordenação Geral/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('03/12/2026')).toBeInTheDocument();
    expect(screen.getByText('02/12/2026')).toBeInTheDocument();
    expect(getAuditoria).toHaveBeenLastCalledWith(
      expect.objectContaining({ usuario_id: '1', page: 1 }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voltar para visão geral' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Linha do tempo de Coordenação Geral/i }),
    ).not.toBeInTheDocument();
  });

  it('exporta CSV com os filtros ativos e trata erro na exportação', async () => {
    const createUrlOriginal = URL.createObjectURL;
    const revokeUrlOriginal = URL.revokeObjectURL;
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = jest.fn(() => 'blob:historico');
    URL.revokeObjectURL = jest.fn();

    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });
    exportarAuditoriaCsv.mockResolvedValueOnce(new Blob(['csv'], { type: 'text/csv' }));

    try {
      renderWidget();
      await screen.findByRole('table');

      fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));

      await waitFor(() => {
        expect(exportarAuditoriaCsv).toHaveBeenCalledTimes(1);
      });
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/Histórico exportado em CSV/i)).toBeInTheDocument();

      exportarAuditoriaCsv.mockRejectedValueOnce(new Error('Falha ao gerar arquivo'));
      fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
      expect(await screen.findByText(/Falha ao gerar arquivo/i)).toBeInTheDocument();
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = createUrlOriginal;
      URL.revokeObjectURL = revokeUrlOriginal;
    }
  });

  it('filtra pelo autor escolhido na lista de usuários da unidade e volta para página 1 ao trocar unidade', async () => {
    listUsers.mockResolvedValue({
      data: [
        { id: 7, nome: 'Zélia Docente', perfil: PERFIS.DOCENTE },
        { id: 3, nome: 'Ana Técnica', perfil: PERFIS.TECNICO },
      ],
    });
    getAuditoria.mockResolvedValue({
      data: [LOG_EXEMPLO],
      pagination: { page: 1, limit: 20, total: 25, total_pages: 2 },
    });

    const { rerender } = renderWidget();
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
    rerender(
      <ToastProvider>
        <MemoryRouter>
          <TrilhaAuditoria />
        </MemoryRouter>
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(getAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
    });
  });

  it('exibe estado vazio e estado de erro com tentar novamente', async () => {
    getAuditoria.mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 0 },
    });

    const { unmount } = renderWidget();
    expect(await screen.findByText(/Nenhuma atividade encontrada/i)).toBeInTheDocument();
    unmount();

    getAuditoria.mockRejectedValueOnce(new Error('Erro 500 ao consultar auditoria'));
    renderWidget();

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
