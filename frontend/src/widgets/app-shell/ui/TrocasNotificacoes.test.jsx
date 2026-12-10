import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as trocaApi from '@/entities/troca';
import { SessionProvider } from '@/entities/user';
import { ApiError } from '@/shared/api';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { HeaderActions } from './HeaderActions.jsx';

jest.mock('@/entities/troca', () => ({
  ...jest.requireActual('@/entities/troca/model/labels.js'),
  getTrocas: jest.fn(),
  responderTroca: jest.fn(),
}));

jest.mock('@/entities/notificacao', () => ({
  getNotificacoes: jest.fn(async () => ({ notificacoes: [], nao_lidas: 0 })),
  marcarNotificacaoComoLida: jest.fn(),
  marcarTodasNotificacoesComoLidas: jest.fn(),
}));

const RECEBIDA = {
  id: 5,
  tipo: 'MUTUA',
  status: 'PENDENTE',
  mensagem: 'Preciso desse horário',
  solicitante: { id: 3, nome: 'Prof. Rafael' },
  destinatario: { id: 2, nome: 'Prof. Diego' },
  laboratorio: { id: 1, nome: 'Informática 01' },
  bloco_alvo: { id: 70, data: '2026-12-01', hora_inicio: '18:30', hora_fim: '20:10' },
  bloco_oferecido: { id: 81, data: '2026-12-03', hora_inicio: '07:30', hora_fim: '09:10' },
};

const ENVIADA = {
  ...RECEBIDA,
  id: 6,
  tipo: 'CESSAO',
  solicitante: { id: 2, nome: 'Prof. Diego' },
  destinatario: { id: 4, nome: 'Profa. Marina' },
  bloco_oferecido: null,
};

const RESPONDIDA = { ...ENVIADA, id: 7, status: 'RECUSADA', respondido_em: '2026-11-20 10:00:00' };

function renderHeader(perfil = 'DOCENTE') {
  const user = { id: 2, nome: 'Prof. Diego', perfil };
  saveSession({ token: makeToken({ id: 2, perfil }), user });
  return render(
    <SessionProvider>
      <MemoryRouter>
        <HeaderActions />
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('Trocas no sino de notificações', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    trocaApi.getTrocas.mockImplementation(async (tipo) =>
      tipo === 'enviadas' ? [ENVIADA, RESPONDIDA] : [RECEBIDA],
    );
    trocaApi.responderTroca.mockResolvedValue({ id: 5, status: 'ACEITA' });
  });

  it('mostra o contador de pedidos recebidos e lista recebidos, enviados e recentes', async () => {
    renderHeader();

    const sino = await screen.findByRole('button', { name: 'Notificações (1 pedido de troca)' });
    fireEvent.click(sino);

    const dialogo = await screen.findByRole('dialog', { name: 'Notificações' });
    expect(within(dialogo).getByText('Pedidos de troca para você')).toBeInTheDocument();
    expect(within(dialogo).getByText('Prof. Rafael')).toBeInTheDocument();
    expect(within(dialogo).getByText(/em troca de 03\/12 · 07:30–09:10/)).toBeInTheDocument();
    expect(within(dialogo).getByText('“Preciso desse horário”')).toBeInTheDocument();
    expect(within(dialogo).getByText('Seus pedidos aguardando resposta')).toBeInTheDocument();
    expect(within(dialogo).getByText('Recusada')).toBeInTheDocument();
  });

  it('aceitar pede confirmação, move foco para Confirmar troca e dispara evento de agenda', async () => {
    const onTrocaAceita = jest.fn();
    window.addEventListener('serlabs:troca-aceita', onTrocaAceita);

    renderHeader();
    fireEvent.click(await screen.findByRole('button', { name: /Notificações \(1/ }));
    await screen.findByText('Prof. Rafael');

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(screen.getByText('Confirmar a troca?')).toBeInTheDocument();
    const confirmarBtn = screen.getByRole('button', { name: 'Confirmar troca' });
    expect(confirmarBtn).toHaveFocus();
    expect(trocaApi.responderTroca).not.toHaveBeenCalled();

    fireEvent.click(confirmarBtn);

    await waitFor(() => expect(trocaApi.responderTroca).toHaveBeenCalledWith(5, 'ACEITAR'));
    expect(await screen.findByRole('status')).toHaveTextContent('Troca aceita!');
    expect(onTrocaAceita).toHaveBeenCalledTimes(1);

    window.removeEventListener('serlabs:troca-aceita', onTrocaAceita);
  });

  it('erro 409 ao aceitar recarrega a lista e sai do modo confirmando', async () => {
    renderHeader();
    fireEvent.click(await screen.findByRole('button', { name: /Notificações \(1/ }));
    await screen.findByText('Prof. Rafael');

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    trocaApi.getTrocas.mockClear();
    trocaApi.responderTroca.mockRejectedValueOnce(
      new ApiError('Pedido cancelado pelo solicitante', 409),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar troca' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Pedido cancelado pelo solicitante');
    expect(screen.queryByText('Confirmar a troca?')).not.toBeInTheDocument();
    await waitFor(() => expect(trocaApi.getTrocas).toHaveBeenCalledTimes(2));
  });

  it('recusar e cancelar chamam a API direto e erros aparecem no próprio sino', async () => {
    renderHeader();
    fireEvent.click(await screen.findByRole('button', { name: /Notificações \(1/ }));
    await screen.findByText('Prof. Rafael');

    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    await waitFor(() => expect(trocaApi.responderTroca).toHaveBeenCalledWith(5, 'RECUSAR'));

    trocaApi.responderTroca.mockRejectedValueOnce(new Error('O pedido já foi respondido'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('O pedido já foi respondido');
  });

  it('Técnico não busca trocas e vê o texto padrão', async () => {
    renderHeader('TECNICO');

    fireEvent.click(screen.getByRole('button', { name: 'Notificações' }));
    expect(await screen.findByText(/Você está em dia!/)).toBeInTheDocument();
    expect(trocaApi.getTrocas).not.toHaveBeenCalled();
  });

  it('Coordenação não busca trocas e vê o texto padrão', async () => {
    renderHeader('COORDENACAO');

    fireEvent.click(screen.getByRole('button', { name: 'Notificações' }));
    expect(await screen.findByText(/Você está em dia!/)).toBeInTheDocument();
    expect(trocaApi.getTrocas).not.toHaveBeenCalled();
  });
});
