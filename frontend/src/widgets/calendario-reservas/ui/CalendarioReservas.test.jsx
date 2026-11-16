import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getLaboratorios } from '@/entities/laboratorio';
import {
  finalizarAula,
  getDisponibilidadeDia,
  getDisponibilidadeMes,
  getHistorico,
  getMinhasReservas,
  getReservas,
  iniciarAula,
} from '@/entities/reserva';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { addMonths, formatDayAriaLabel, formatLocalDate } from '@/shared/ui/Calendar';
import { ToastProvider } from '@/shared/ui/Toast';
import { CalendarioReservas } from './CalendarioReservas.jsx';

jest.mock('@/entities/laboratorio', () => ({
  ...jest.requireActual('@/entities/laboratorio'),
  getLaboratorios: jest.fn(),
}));

jest.mock('@/entities/reserva', () => ({
  ...jest.requireActual('@/entities/reserva'),
  getReservas: jest.fn(),
  getMinhasReservas: jest.fn(),
  getHistorico: jest.fn(),
  getDisponibilidadeMes: jest.fn(),
  getDisponibilidadeDia: jest.fn(),
  iniciarAula: jest.fn(),
  finalizarAula: jest.fn(),
}));

// Com os relógios de teste, só a Date é trocada (o resto segue real para o waitFor funcionar)
const SO_DATA = [
  'nextTick',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'performance',
  'hrtime',
];

const HOJE = formatLocalDate(new Date());
const MES = HOJE.slice(0, 7);
const MES_ANTERIOR = addMonths(MES, -1);
const MES_SEGUINTE = addMonths(MES, 1);
// Outro dia do mês atual (nunca hoje)
const OUTRO_DIA = HOJE.endsWith('-15') ? `${MES}-16` : `${MES}-15`;
const DIA_PASSADO = `${MES_ANTERIOR}-10`;
const DIA_FUTURO = `${MES_SEGUINTE}-10`;

const LABORATORIOS = [
  { id: 1, nome: 'Informática LAB 01', area_codigo: 'TI' },
  { id: 2, nome: 'Anatomia 1', area_codigo: 'SAUDE' },
];

function reservaDeGestao({ id, status = 'APROVADA', lab = LABORATORIOS[0], docente, ...bloco }) {
  return {
    id,
    codigo: `COD-${id}`,
    status,
    docente_nome: docente ?? 'Prof. Rafael',
    disciplina: `Disciplina ${id}`,
    curso: 'Sistemas',
    area_codigo: lab.area_codigo,
    laboratorio: { id: lab.id, nome: lab.nome, area_codigo: lab.area_codigo },
    horarios: [
      {
        bloco_id: id * 10,
        grupo: 1,
        data: HOJE,
        hora_inicio: '18:30',
        hora_fim: '20:10',
        situacao_aula: null,
        ...bloco,
      },
    ],
  };
}

const RESERVAS_GESTAO = [
  reservaDeGestao({ id: 1, hora_inicio: '18:30', hora_fim: '20:10' }),
  reservaDeGestao({
    id: 2,
    lab: LABORATORIOS[1],
    docente: 'Profa. Marina',
    hora_inicio: '08:00',
    hora_fim: '09:40',
  }),
  reservaDeGestao({ id: 3, data: OUTRO_DIA, hora_inicio: '14:00', hora_fim: '15:40' }),
  reservaDeGestao({ id: 4, data: DIA_PASSADO, hora_inicio: '10:00', hora_fim: '11:40' }),
  reservaDeGestao({ id: 5, data: DIA_FUTURO, hora_inicio: '19:00', hora_fim: '20:40' }),
  reservaDeGestao({ id: 6, status: 'REJEITADA', hora_inicio: '16:00', hora_fim: '17:40' }),
];

function renderCalendario(perfil = 'TECNICO') {
  const user = { id: 5, nome: 'Usuário Teste', perfil };
  saveSession({ token: makeToken({ id: user.id, perfil }), user });

  return render(
    <ToastProvider>
      <SessionProvider>
        <CalendarioReservas />
      </SessionProvider>
    </ToastProvider>,
  );
}

const celula = (iso) => screen.getByRole('gridcell', { name: formatDayAriaLabel(iso) });

describe('CalendarioReservas', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.clearAllMocks();
    getLaboratorios.mockResolvedValue(LABORATORIOS);
    getReservas.mockResolvedValue(RESERVAS_GESTAO);
    getMinhasReservas.mockResolvedValue([]);
    getHistorico.mockResolvedValue([]);
    getDisponibilidadeMes.mockResolvedValue([]);
    getDisponibilidadeDia.mockResolvedValue([]);
    iniciarAula.mockResolvedValue({});
    finalizarAula.mockResolvedValue({});
  });

  describe('como Técnico', () => {
    it('abre em hoje e lista as reservas do dia em ordem de horário, com laboratório, docente e status', async () => {
      renderCalendario();

      expect(
        await screen.findByRole('heading', { name: 'Informática LAB 01' }),
      ).toBeInTheDocument();
      const titulos = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
      expect(titulos).toEqual(['Anatomia 1', 'Informática LAB 01']); // 08:00 antes de 18:30

      expect(screen.getByText('08:00 às 09:40', { exact: false })).toBeInTheDocument();
      expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
      expect(screen.getByText('Prof. Rafael')).toBeInTheDocument();
      expect(screen.getByText('Disciplina 1 · Sistemas')).toBeInTheDocument();
      expect(screen.getAllByText('Aprovada')).toHaveLength(2);
      expect(document.querySelector('.agenda-dia__contagem')).toHaveTextContent('2 reservas');
    });

    it('ignora reservas rejeitadas e canceladas', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      expect(screen.queryByText('Disciplina 6 · Sistemas')).not.toBeInTheDocument();
    });

    it('marca no calendário os dias com reserva e mostra o dia escolhido', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      expect(within(celula(HOJE)).getByText('2 reservas')).toBeInTheDocument();
      expect(within(celula(OUTRO_DIA)).getByText('1 reserva')).toBeInTheDocument();
      expect(celula(HOJE)).toHaveAttribute('aria-selected', 'true');

      fireEvent.click(celula(OUTRO_DIA));

      expect(celula(OUTRO_DIA)).toHaveAttribute('aria-selected', 'true');
      expect(celula(HOJE)).toHaveAttribute('aria-selected', 'false');
      expect(screen.getByText('Disciplina 3 · Sistemas')).toBeInTheDocument();
      expect(screen.queryByText('Disciplina 1 · Sistemas')).not.toBeInTheDocument();
    });

    it('mostra a mensagem de estado vazio em dia sem reservas', async () => {
      getReservas.mockResolvedValue([]);
      renderCalendario();

      expect(await screen.findByText('Nenhuma reserva para este dia')).toBeInTheDocument();
      expect(screen.getByText('Sem reservas')).toBeInTheDocument();
    });

    it('navega para meses futuros e passados e mostra as reservas deles', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
      fireEvent.click(celula(DIA_FUTURO));
      expect(await screen.findByText('Disciplina 5 · Sistemas')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
      fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
      fireEvent.click(celula(DIA_PASSADO));
      expect(await screen.findByText('Disciplina 4 · Sistemas')).toBeInTheDocument();
    });

    it('não busca de novo ao trocar de mês (a lista inteira já veio)', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
      fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));

      expect(getReservas).toHaveBeenCalledTimes(1);
    });

    it('filtra por laboratório', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.change(screen.getByLabelText('Filtrar por laboratório'), {
        target: { value: '2' },
      });

      expect(screen.getByRole('heading', { name: 'Anatomia 1' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Informática LAB 01' })).not.toBeInTheDocument();
      expect(document.querySelector('.agenda-dia__contagem')).toHaveTextContent('1 reserva');
    });

    it('não mostra o filtro de área para o Técnico', async () => {
      renderCalendario('TECNICO');
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      expect(
        screen.queryByRole('radiogroup', { name: 'Filtrar por área' }),
      ).not.toBeInTheDocument();
    });

    it('mostra a mensagem de erro e tenta de novo', async () => {
      getReservas.mockRejectedValueOnce(new Error('Falha de conexão com a API'));
      renderCalendario();

      expect(await screen.findByText('Falha de conexão com a API')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/i }));

      expect(
        await screen.findByRole('heading', { name: 'Informática LAB 01' }),
      ).toBeInTheDocument();
      expect(getReservas).toHaveBeenCalledTimes(2);
    });

    it('permite voltar para hoje depois de navegar', async () => {
      renderCalendario();
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
      fireEvent.click(celula(DIA_FUTURO));
      fireEvent.click(screen.getByRole('button', { name: 'Voltar para hoje' }));

      expect(celula(HOJE)).toHaveAttribute('aria-selected', 'true');
      expect(
        await screen.findByRole('heading', { name: 'Informática LAB 01' }),
      ).toBeInTheDocument();
    });

    describe('aula de hoje', () => {
      it('começa e finaliza a aula de uma reserva aprovada de hoje', async () => {
        renderCalendario();
        await screen.findByRole('heading', { name: 'Informática LAB 01' });

        const botoes = screen.getAllByRole('button', { name: 'Começar aula' });
        expect(botoes).toHaveLength(2);
        fireEvent.click(botoes[1]); // Informática LAB 01 (reserva 1, bloco 10)

        await waitFor(() => expect(iniciarAula).toHaveBeenCalledWith(10));
        expect(await screen.findByText('Em andamento')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Finalizar aula' }));

        await waitFor(() => expect(finalizarAula).toHaveBeenCalledWith(10));
        expect(await screen.findByText('Aula concluída')).toBeInTheDocument();
      });

      it('não oferece começar aula em outro dia', async () => {
        renderCalendario();
        await screen.findByRole('heading', { name: 'Informática LAB 01' });

        fireEvent.click(celula(OUTRO_DIA));

        expect(screen.getByText('Disciplina 3 · Sistemas')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
      });

      it('não oferece começar aula para reserva pendente', async () => {
        getReservas.mockResolvedValue([reservaDeGestao({ id: 8, status: 'PENDENTE' })]);
        renderCalendario();

        expect(await screen.findByText('Pendente')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
      });

      it('avisa quando o servidor recusa começar a aula', async () => {
        iniciarAula.mockRejectedValueOnce(new Error('Aula já iniciada'));
        renderCalendario();
        await screen.findByRole('heading', { name: 'Informática LAB 01' });

        fireEvent.click(screen.getAllByRole('button', { name: 'Começar aula' })[0]);

        expect(await screen.findByText('Aula já iniciada')).toBeInTheDocument();
      });
    });
  });

  describe('como Coordenação', () => {
    it('filtra por área', async () => {
      renderCalendario('COORDENACAO');
      await screen.findByRole('heading', { name: 'Informática LAB 01' });

      fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

      expect(screen.getByRole('heading', { name: 'Anatomia 1' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Informática LAB 01' })).not.toBeInTheDocument();
      // o seletor de laboratório só lista os da área escolhida
      const opcoes = within(screen.getByLabelText('Filtrar por laboratório'))
        .getAllByRole('option')
        .map((o) => o.textContent);
      expect(opcoes).toEqual(['Todos os laboratórios', 'Anatomia 1']);
    });
  });

  describe('como Docente', () => {
    const MINHA_RESERVA = {
      id: 20,
      bloco_id: 200,
      codigo: 'TI-2026-00020',
      status: 'APROVADA',
      data: HOJE,
      hora_inicio: '19:00',
      hora_fim: '20:40',
      laboratorio: { id: 1, nome: 'Informática LAB 01', area_codigo: 'TI' },
      disciplina: 'Redes',
      curso: 'Sistemas',
      docente_nome: 'Eu mesmo',
      situacao_aula: null,
    };

    it('mostra só as próprias reservas (próximas e histórico), sem chamar a lista geral', async () => {
      getMinhasReservas.mockResolvedValue([MINHA_RESERVA]);
      getHistorico.mockResolvedValue([
        { ...MINHA_RESERVA, id: 21, bloco_id: 210, data: DIA_PASSADO, disciplina: 'Antiga' },
      ]);
      renderCalendario('DOCENTE');

      expect(await screen.findByText('Redes · Sistemas')).toBeInTheDocument();
      expect(getReservas).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
      fireEvent.click(celula(DIA_PASSADO));
      expect(await screen.findByText('Antiga · Sistemas')).toBeInTheDocument();
    });

    it('permite começar a aula de hoje nas próprias reservas', async () => {
      getMinhasReservas.mockResolvedValue([MINHA_RESERVA]);
      renderCalendario('DOCENTE');

      fireEvent.click(await screen.findByRole('button', { name: 'Começar aula' }));

      await waitFor(() => expect(iniciarAula).toHaveBeenCalledWith(200));
    });

    it('alterna para todos os laboratórios usando a disponibilidade do mês e do dia', async () => {
      getMinhasReservas.mockResolvedValue([MINHA_RESERVA]);
      getDisponibilidadeMes.mockImplementation((labId) =>
        Promise.resolve(
          labId === 2
            ? [{ data: OUTRO_DIA, turnos: { MANHA: 'OCUPADO', TARDE: 'LIVRE', NOITE: 'LIVRE' } }]
            : [],
        ),
      );
      getDisponibilidadeDia.mockImplementation((labId, data) =>
        Promise.resolve(
          labId === 2 && data === OUTRO_DIA
            ? [
                {
                  id: 300,
                  reserva_id: 30,
                  data: OUTRO_DIA,
                  hora_inicio: '08:00',
                  hora_fim: '09:40',
                  status: 'APROVADA',
                  docente_nome: 'Profa. Marina',
                  disciplina: 'Anatomia',
                  codigo: 'SAU-2026-00030',
                },
              ]
            : [],
        ),
      );
      renderCalendario('DOCENTE');
      await screen.findByText('Redes · Sistemas');

      fireEvent.click(screen.getByRole('radio', { name: 'Todos os laboratórios' }));

      await waitFor(() => expect(getDisponibilidadeMes).toHaveBeenCalledWith(2, MES));
      expect(getDisponibilidadeMes).toHaveBeenCalledWith(1, MES);

      fireEvent.click(celula(OUTRO_DIA));

      expect(await screen.findByRole('heading', { name: 'Anatomia 1' })).toBeInTheDocument();
      expect(screen.getByText('Profa. Marina')).toBeInTheDocument();
      expect(screen.getByText('Anatomia')).toBeInTheDocument();
      expect(getDisponibilidadeDia).toHaveBeenCalledWith(2, OUTRO_DIA);
      // reserva de outro docente: sem botão de aula
      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
    });

    it('busca a disponibilidade do novo mês ao navegar na visão de todos os laboratórios', async () => {
      renderCalendario('DOCENTE');
      await screen.findByText('Nenhuma reserva para este dia');
      fireEvent.click(screen.getByRole('radio', { name: 'Todos os laboratórios' }));
      await waitFor(() => expect(getDisponibilidadeMes).toHaveBeenCalledWith(1, MES));

      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));

      await waitFor(() => expect(getDisponibilidadeMes).toHaveBeenCalledWith(1, MES_SEGUINTE));
      expect(getDisponibilidadeMes).toHaveBeenCalledWith(2, MES_SEGUINTE);
    });
  });

  describe('janela de novos agendamentos', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('marca só os dias entre 72 h e 15 dias a partir de hoje', async () => {
      jest.useFakeTimers({ now: new Date(2026, 10, 12, 10, 0, 0), doNotFake: SO_DATA });
      getReservas.mockResolvedValue([]);
      renderCalendario();
      await screen.findByText('Nenhuma reserva para este dia');

      const temFaixa = (iso) => celula(iso).querySelector('.calendario-reservas__janela') !== null;

      expect(temFaixa('2026-11-12')).toBe(false); // hoje: falta antecedência
      expect(temFaixa('2026-11-14')).toBe(false); // menos de 72 h
      expect(temFaixa('2026-11-15')).toBe(true); // primeiro dia permitido
      expect(temFaixa('2026-11-27')).toBe(true); // hoje + 15 dias
      expect(temFaixa('2026-11-28')).toBe(false); // passou do limite
    });
  });

  describe('fuso horário', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('usa o dia local mesmo à noite, quando o UTC já virou o dia', async () => {
      // 23:30 do dia 12/11/2026 no horário local (em UTC-3 já seria dia 13 em UTC)
      jest.useFakeTimers({
        now: new Date(2026, 10, 12, 23, 30, 0),
        doNotFake: SO_DATA,
      });
      getReservas.mockResolvedValue([]);
      renderCalendario();

      expect(
        await screen.findByRole('heading', { name: 'Quinta-feira, 12 de novembro de 2026' }),
      ).toBeInTheDocument();
      expect(celula('2026-11-12')).toHaveAttribute('aria-current', 'date');
    });
  });
});
