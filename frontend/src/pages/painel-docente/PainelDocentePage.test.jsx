import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as reservaApi from '@/entities/reserva/api/reservaApi.js';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { PainelDocentePage } from './PainelDocentePage.jsx';

const DOCENTE = { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' };

function renderPainelDocente() {
  saveSession({ token: makeToken({ id: DOCENTE.id, perfil: DOCENTE.perfil }), user: DOCENTE });
  return render(
    <SessionProvider>
      <PainelDocentePage />
    </SessionProvider>,
  );
}

describe('PainelDocentePage (Bloco C3, C4 e C5)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.restoreAllMocks();
  });

  it('carrega e exibe Meus Laboratórios (+ Agendar Lab e carrossel) e Histórico', async () => {
    renderPainelDocente();

    expect(screen.getByRole('status', { name: /Carregando agendamentos/i })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Histórico' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ Agendar Lab/i })).toBeInTheDocument();
    expect(screen.getByText('FFB172730402')).toBeInTheDocument();
    expect(screen.getByText('FFB172730390')).toBeInTheDocument();
  });

  it('abre e fecha o modal placeholder de "+ Agendar Lab"', async () => {
    renderPainelDocente();

    const btnAgendar = await screen.findByRole('button', { name: /\+ Agendar Lab/i });
    fireEvent.click(btnAgendar);

    expect(screen.getByRole('dialog', { name: /Agendar Laboratório/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog', { name: /Agendar Laboratório/i })).not.toBeInTheDocument();
  });

  it('filtra o histórico pela busca por texto e permite limpar a busca ou ver detalhes', async () => {
    renderPainelDocente();
    await screen.findByRole('heading', { name: 'Histórico' });

    const inputBusca = screen.getByLabelText('Buscar no histórico');
    fireEvent.change(inputBusca, { target: { value: 'ANA172730387' } });

    expect(screen.getByText('ANA172730387')).toBeInTheDocument();
    expect(screen.queryByText('FFB172730390')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver Detalhes' }));
    expect(screen.getByRole('dialog', { name: /Detalhes do Histórico/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    fireEvent.change(inputBusca, { target: { value: 'termo-inexistente-xyz' } });
    expect(screen.getByText(/Nenhum agendamento encontrado no histórico/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByText('FFB172730390')).toBeInTheDocument();
  });

  it('exibe estado de erro e permite tentar de novo (C5)', async () => {
    const spy = jest
      .spyOn(reservaApi, 'getMinhasReservas')
      .mockRejectedValueOnce(new Error('Falha temporária na rede'));

    renderPainelDocente();

    expect(await screen.findByRole('alert')).toHaveTextContent('Falha temporária na rede');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Meus Laboratórios' })).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
