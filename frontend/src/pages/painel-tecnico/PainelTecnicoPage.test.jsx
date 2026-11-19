import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getAreas } from '@/entities/area';
import { SessionProvider } from '@/entities/user';
import { getLaboratorios, getStatusAoVivo } from '@/entities/laboratorio/api/laboratorioApi.js';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { ToastProvider } from '@/shared/ui/Toast';
import { PainelTecnicoPage } from './PainelTecnicoPage.jsx';

jest.mock('@/entities/laboratorio/api/laboratorioApi.js');
jest.mock('@/entities/area', () => ({ getAreas: jest.fn() }));

const USERS = {
  TECNICO: { id: 3, nome: 'Carla Técnica', perfil: 'TECNICO' },
  COORDENACAO: { id: 1, nome: 'Coordenação Geral', perfil: 'COORDENACAO' },
};

const LAB = {
  id: 1,
  area_codigo: 'TI',
  nome: 'Informática LAB 01',
  localizacao: 'Sala 701',
  capacidade: 50,
  descricao: null,
  ativo: true,
};

function renderComo(perfil, locationState) {
  const user = USERS[perfil];
  saveSession({ token: makeToken({ id: user.id, perfil }), user });
  return render(
    <ToastProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[{ pathname: '/painel/tecnico', state: locationState }]}>
          <PainelTecnicoPage />
        </MemoryRouter>
      </SessionProvider>
    </ToastProvider>,
  );
}

function nomesDasAbas() {
  return screen.getAllByRole('tab').map((aba) => aba.textContent);
}

describe('PainelTecnicoPage (blocos D, E e F)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.resetAllMocks();
    getStatusAoVivo.mockResolvedValue([{ ...LAB, status: { situacao: 'LIVRE' } }]);
    getLaboratorios.mockResolvedValue([LAB]);
    getAreas.mockResolvedValue([]);
  });

  describe('como Técnico', () => {
    it('abre no painel ao vivo e só mostra as abas dele', async () => {
      renderComo('TECNICO');

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'tabpanel-ao-vivo');
      expect(nomesDasAbas()).toEqual([
        'Painel ao vivo',
        'Laboratórios',
        'Aprovações',
        'Calendário',
      ]);
    });

    it('troca o conteúdo ao mudar de aba', async () => {
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('tab', { name: 'Laboratórios' }));

      expect(await screen.findByText('Sem descrição cadastrada.')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Laboratórios' })).toHaveAttribute(
        'aria-selected',
        'true',
      );

      fireEvent.click(screen.getByRole('tab', { name: 'Aprovações' }));

      expect(
        await screen.findByRole('heading', { name: /Fila de aprovação/i }),
      ).toBeInTheDocument();
    });

    it('abre direto na aba pedida (volta do dashboard de um laboratório)', async () => {
      renderComo('TECNICO', { tab: 'laboratorios' });

      expect(await screen.findByText('Sem descrição cadastrada.')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Laboratórios' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('ignora uma aba pedida que o perfil não tem', async () => {
      renderComo('TECNICO', { tab: 'relatorios' });

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Painel ao vivo' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('não vê Relatórios, Turmas nem Usuários', () => {
      renderComo('TECNICO');

      expect(screen.queryByRole('tab', { name: 'Relatórios' })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Turmas' })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Usuários' })).not.toBeInTheDocument();
    });
  });

  describe('como Coordenação', () => {
    it('vê as abas do Técnico mais Relatórios, Turmas e Usuários', () => {
      renderComo('COORDENACAO');

      expect(nomesDasAbas()).toEqual([
        'Painel ao vivo',
        'Laboratórios',
        'Aprovações',
        'Calendário',
        'Relatórios',
        'Turmas',
        'Usuários',
      ]);
    });

    it('abre as áreas extras (Relatórios, Turmas e Usuários)', async () => {
      renderComo('COORDENACAO');

      fireEvent.click(screen.getByRole('tab', { name: 'Relatórios' }));
      expect(await screen.findByRole('heading', { name: 'Relatórios' })).toBeInTheDocument();
      expect(screen.queryByText('Em construção')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: 'Turmas' }));
      expect(await screen.findByRole('heading', { name: 'Turmas' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: 'Usuários' }));
      expect(await screen.findByRole('heading', { name: 'Usuários' })).toBeInTheDocument();
    });
  });
});
