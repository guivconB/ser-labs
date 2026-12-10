import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as notificacaoApi from '@/entities/notificacao';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { HeaderActions } from './HeaderActions.jsx';

jest.mock('@/entities/notificacao', () => ({
  getNotificacoes: jest.fn(),
  marcarNotificacaoComoLida: jest.fn(),
  marcarTodasNotificacoesComoLidas: jest.fn(),
}));

jest.mock('@/entities/troca', () => ({
  ...jest.requireActual('@/entities/troca/model/labels.js'),
  getTrocas: jest.fn(async () => []),
  responderTroca: jest.fn(),
}));

function renderHeader(perfil = 'TECNICO') {
  const user = { id: 2, nome: 'Téc. Ana', perfil };
  saveSession({ token: makeToken({ id: 2, perfil }), user });
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={['/painel/tecnico']}>
        <Routes>
          <Route path="/painel/tecnico" element={<HeaderActions />} />
          <Route path="/painel/tecnico/aprovacoes" element={<div>Tela Aprovações</div>} />
        </Routes>
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('Notificações reais no sino do Header', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  it('exibe badge de não lidas, marca como lida ao clicar e navega pelo link', async () => {
    notificacaoApi.getNotificacoes.mockResolvedValue({
      notificacoes: [
        {
          id: 10,
          titulo: 'Nova solicitação de reserva',
          mensagem: 'Uma nova reserva aguarda aprovação.',
          link: '/painel/tecnico/aprovacoes',
          lida: false,
        },
      ],
      nao_lidas: 1,
    });
    notificacaoApi.marcarNotificacaoComoLida.mockResolvedValue({ id: 10, lida: true });

    renderHeader();

    const sino = await screen.findByRole('button', { name: 'Notificações (1 não lida)' });
    fireEvent.click(sino);

    const dialogo = await screen.findByRole('dialog', { name: 'Notificações' });
    const itemBtn = within(dialogo).getByRole('button', { name: /Nova solicitação de reserva/ });
    fireEvent.click(itemBtn);

    await waitFor(() => {
      expect(notificacaoApi.marcarNotificacaoComoLida).toHaveBeenCalledWith(10);
    });
    expect(await screen.findByText('Tela Aprovações')).toBeInTheDocument();
  });

  it('permite marcar todas como lidas e exibe estado vazio quando não há notificações', async () => {
    notificacaoApi.getNotificacoes.mockResolvedValue({
      notificacoes: [
        { id: 1, titulo: 'Aviso 1', mensagem: 'Mensagem 1', lida: false },
        { id: 2, titulo: 'Aviso 2', mensagem: 'Mensagem 2', lida: false },
      ],
      nao_lidas: 2,
    });
    notificacaoApi.marcarTodasNotificacoesComoLidas.mockResolvedValue({ atualizadas: 2 });

    renderHeader();

    const sino = await screen.findByRole('button', { name: 'Notificações (2 não lidas)' });
    fireEvent.click(sino);

    const btnTodas = await screen.findByRole('button', { name: 'Marcar todas como lidas' });
    fireEvent.click(btnTodas);

    await waitFor(() => {
      expect(notificacaoApi.marcarTodasNotificacoesComoLidas).toHaveBeenCalled();
    });

    notificacaoApi.getNotificacoes.mockResolvedValue({ notificacoes: [], nao_lidas: 0 });
    renderHeader();
    const sinoVazio = (await screen.findAllByRole('button', { name: 'Notificações' }))[1];
    fireEvent.click(sinoVazio);
    expect(
      await screen.findByText(
        'Você está em dia! Avisos sobre reservas, aprovações e trocas aparecerão aqui.',
      ),
    ).toBeInTheDocument();
  });
});
