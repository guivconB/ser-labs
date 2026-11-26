import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PERFIS, useSession } from '@/entities/user';
import { listInstituicoes, listUnidades, updateUnidade } from '@/entities/unidade';
import { ToastProvider } from '@/shared/ui/Toast';
import { GestaoUnidades } from './GestaoUnidades.jsx';

jest.mock('@/entities/user', () => ({
  ...jest.requireActual('@/entities/user'),
  useSession: jest.fn(),
  listUsers: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/entities/area', () => ({
  getAreas: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/entities/unidade', () => ({
  listUnidades: jest.fn(),
  listInstituicoes: jest.fn(),
  createUnidade: jest.fn(),
  updateUnidade: jest.fn(),
  createInstituicao: jest.fn(),
  updateInstituicao: jest.fn(),
  listVinculos: jest.fn().mockResolvedValue([]),
  upsertVinculo: jest.fn(),
  deleteVinculo: jest.fn(),
}));

const UNIDADE_AJU = {
  id: 1,
  instituicao_id: 1,
  instituicao_codigo: 'SER',
  instituicao_nome: 'Ser Educacional',
  codigo: 'AJU',
  nome: 'Unidade Aracaju',
  cidade: 'Aracaju',
  uf: 'SE',
  timezone: 'America/Maceio',
  ativo: true,
};

const INSTITUICAO_SER = {
  id: 1,
  codigo: 'SER',
  nome: 'Ser Educacional',
  cnpj: null,
  dominio_email: 'serlabs.edu.br',
  ativo: true,
};

function renderWidget() {
  return render(
    <ToastProvider>
      <GestaoUnidades />
    </ToastProvider>,
  );
}

describe('GestaoUnidades (#26)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exibe estado de erro com opção de tentar de novo quando falha a carga', async () => {
    useSession.mockReturnValue({ user: { id: 99, perfil: PERFIS.ADMIN } });
    listUnidades.mockRejectedValueOnce(new Error('Falha de rede'));
    listInstituicoes.mockResolvedValueOnce([]);

    renderWidget();

    expect(await screen.findByText('Falha de rede')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('exibe estado vazio quando não há unidades', async () => {
    useSession.mockReturnValue({ user: { id: 99, perfil: PERFIS.ADMIN } });
    listUnidades.mockResolvedValueOnce([]);
    listInstituicoes.mockResolvedValueOnce([]);

    renderWidget();

    expect(
      await screen.findByText('Nenhuma unidade encontrada para os filtros aplicados.'),
    ).toBeInTheDocument();
  });

  it('ADMIN lista unidades, alterna para Instituições e exibe erro 409 ao desativar unidade bloqueada', async () => {
    useSession.mockReturnValue({ user: { id: 99, perfil: PERFIS.ADMIN } });
    listUnidades.mockResolvedValue([UNIDADE_AJU]);
    listInstituicoes.mockResolvedValue([INSTITUICAO_SER]);
    updateUnidade.mockRejectedValueOnce(
      new Error('Não é possível desativar a unidade porque há 2 reserva(s) futura(s).'),
    );

    renderWidget();

    expect(await screen.findByText('Unidade Aracaju')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Nova unidade' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desativar' }));
    await waitFor(() => {
      expect(
        screen.getByText('Não é possível desativar a unidade porque há 2 reserva(s) futura(s).'),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('radio', { name: 'Instituições' }));
    expect(await screen.findByText('serlabs.edu.br')).toBeInTheDocument();
  });

  it('COORDENACAO vê apenas sua unidade e vínculos, sem criar/editar/desativar unidades ou instituições', async () => {
    useSession.mockReturnValue({ user: { id: 1, perfil: PERFIS.COORDENACAO } });
    listUnidades.mockResolvedValueOnce([UNIDADE_AJU]);

    renderWidget();

    expect(await screen.findByText('Unidade Aracaju')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Nova unidade' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Instituições' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vínculos' })).toBeInTheDocument();
  });
});
