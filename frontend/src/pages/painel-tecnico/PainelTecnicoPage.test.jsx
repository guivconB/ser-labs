import { fireEvent, render, screen, within } from '@testing-library/react';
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
    it('abre no painel ao vivo e mostra as abas condensadas do Técnico', async () => {
      renderComo('TECNICO');

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'tabpanel-ao-vivo');
      expect(nomesDasAbas()).toEqual(['Painel ao vivo', 'Agendamentos', 'Gestão']);
    });

    it('troca entre Agendamentos (Aprovações e Calendário) e Gestão (Laboratórios direto)', async () => {
      renderComo('TECNICO');
      await screen.findByText('Informática LAB 01');

      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));

      expect(await screen.findByText('Sem descrição cadastrada.')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Gestão' })).toHaveAttribute('aria-selected', 'true');
      // Técnico só tem Laboratórios dentro de Gestão, então não exibe sub-abas
      expect(
        screen.queryByRole('radiogroup', { name: 'Seções de Gestão' }),
      ).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: 'Agendamentos' }));

      expect(
        await screen.findByRole('heading', { name: /Fila de aprovação/i }),
      ).toBeInTheDocument();
      const subnav = screen.getByRole('radiogroup', { name: 'Seções de Agendamentos' });
      expect(within(subnav).getByRole('radio', { name: 'Aprovações' })).toBeChecked();
      expect(within(subnav).getByRole('radio', { name: 'Calendário' })).toBeInTheDocument();

      const btnAgendar = screen.getByRole('button', { name: '+ Agendar Lab' });
      expect(btnAgendar).toBeInTheDocument();
      fireEvent.click(btnAgendar);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('abre direto na aba Gestão/Laboratórios (volta do dashboard de um laboratório)', async () => {
      renderComo('TECNICO', { tab: 'gestao', subTab: 'laboratorios' });

      expect(await screen.findByText('Sem descrição cadastrada.')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Gestão' })).toHaveAttribute('aria-selected', 'true');
    });

    it('mantém compatibilidade com navegação antiga (tab: "laboratorios")', async () => {
      renderComo('TECNICO', { tab: 'laboratorios' });

      expect(await screen.findByText('Sem descrição cadastrada.')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Gestão' })).toHaveAttribute('aria-selected', 'true');
    });

    it('ignora uma aba pedida que o perfil não tem', async () => {
      renderComo('TECNICO', { tab: 'relatorios' });

      expect(await screen.findByText('Informática LAB 01')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Painel ao vivo' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('não vê Relatórios nem as sub-abas Turmas e Usuários', () => {
      renderComo('TECNICO');

      expect(screen.queryByRole('tab', { name: 'Relatórios' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));
      expect(screen.queryByRole('radio', { name: 'Turmas' })).not.toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: 'Usuários' })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('radio', { name: 'Histórico de atividades' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('como Coordenação', () => {
    it('vê as 4 abas condensadas no topo', () => {
      renderComo('COORDENACAO');

      expect(nomesDasAbas()).toEqual(['Painel ao vivo', 'Agendamentos', 'Gestão', 'Relatórios']);
    });

    it('navega pelas sub-abas de Gestão (Laboratórios, Turmas, Usuários e Histórico de atividades) e por Relatórios', async () => {
      renderComo('COORDENACAO');

      fireEvent.click(screen.getByRole('tab', { name: 'Gestão' }));
      const subnavGestao = screen.getByRole('radiogroup', { name: 'Seções de Gestão' });
      expect(within(subnavGestao).getByRole('radio', { name: 'Laboratórios' })).toBeChecked();

      fireEvent.click(within(subnavGestao).getByRole('radio', { name: 'Turmas' }));
      expect(await screen.findByRole('heading', { name: 'Turmas' })).toBeInTheDocument();

      fireEvent.click(within(subnavGestao).getByRole('radio', { name: 'Usuários' }));
      expect(await screen.findByRole('heading', { name: 'Usuários' })).toBeInTheDocument();

      fireEvent.click(within(subnavGestao).getByRole('radio', { name: 'Histórico de atividades' }));
      expect(
        await screen.findByRole('heading', { name: 'Histórico de atividades' }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: 'Relatórios' }));
      expect(await screen.findByRole('heading', { name: 'Relatórios' })).toBeInTheDocument();
      expect(screen.queryByText('Em construção')).not.toBeInTheDocument();
    });
  });
});
