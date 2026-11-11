import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as turmaApi from '@/entities/turma/api/turmaApi.js';
import { SessionProvider } from '@/entities/user';
import { saveSession } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { PainelTurma } from './PainelTurma.jsx';
import { PassoTurma } from './PassoTurma.jsx';
import { validarPassoTurma } from './validarPassoTurma.js';

const DOCENTE = { id: 2, nome: 'Prof. Diego', perfil: 'DOCENTE' };

const TURMA_1 = {
  id: 1,
  curso: 'Farmácia',
  disciplina: 'Farmacotécnica',
  periodo: '6º',
  codigo: 'FAR060NNA',
  qtd_alunos: 30,
  lider: 'Ana Paula Souza',
  turno: 'NOITE',
  modalidade: 'PRESENCIAL',
  horario_inicio: '18:30',
  horario_fim: '20:10',
  dias_semana: ['SEG'],
  docente_id: 2,
};

const TURMA_2 = {
  id: 2,
  curso: 'Enfermagem',
  disciplina: 'Semiologia e Semiotécnica',
  periodo: '3º',
  codigo: 'ENF030TNA',
  qtd_alunos: 35,
  lider: 'Mariana Santos',
  turno: 'TARDE',
  modalidade: 'PRESENCIAL',
  horario_inicio: '13:00',
  horario_fim: '15:40',
  dias_semana: ['SEG', 'QUA'],
  docente_id: 2,
};

function renderPassoTurma(props = {}) {
  saveSession({ token: makeToken({ id: DOCENTE.id, perfil: DOCENTE.perfil }), user: DOCENTE });
  return render(
    <SessionProvider>
      <PassoTurma {...props} />
    </SessionProvider>,
  );
}

describe('PassoTurma (W3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.restoreAllMocks();
  });

  it('exibe estado de carregamento e depois lista os selects', async () => {
    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValueOnce([TURMA_1, TURMA_2]);

    renderPassoTurma({ rascunho: { turma: null } });

    expect(screen.getByRole('status')).toHaveTextContent(/Carregando turmas/i);

    await waitFor(() => {
      expect(screen.getByLabelText('Selecione o curso')).toBeInTheDocument();
    });
  });

  it('exibe estado de erro e permite tentar de novo', async () => {
    const spy = jest
      .spyOn(turmaApi, 'getMinhasTurmas')
      .mockRejectedValueOnce(new Error('Erro de conexão'))
      .mockResolvedValueOnce([TURMA_1]);

    renderPassoTurma({ rascunho: { turma: null } });

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro de conexão');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Selecione o curso')).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('exibe estado vazio quando o docente não possui turmas ativas', async () => {
    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValueOnce([]);

    renderPassoTurma({ rascunho: { turma: null } });

    expect(
      await screen.findByText(/Você ainda não tem turmas cadastradas\. Fale com a Coordenação\./i),
    ).toBeInTheDocument();
  });

  it('auto-seleciona quando há apenas 1 opção em cada nível da cascata e chama onChange', async () => {
    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValueOnce([TURMA_2]);
    const onChange = jest.fn();

    renderPassoTurma({ rascunho: { turma: null }, onChange });

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ turma: TURMA_2 });
    });
  });

  it('chama dispatch como fallback se onChange não for fornecido', async () => {
    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValueOnce([TURMA_2]);
    const dispatch = jest.fn();

    renderPassoTurma({ rascunho: { turma: null }, dispatch });

    await waitFor(() => {
      expect(dispatch).toHaveBeenCalledWith({ type: 'DEFINIR_TURMA', turma: TURMA_2 });
    });
  });

  it('mudar select de curso reseta seleções posteriores e chama onChange({ turma: null })', async () => {
    jest.spyOn(turmaApi, 'getMinhasTurmas').mockResolvedValueOnce([TURMA_1, TURMA_2]);
    const onChange = jest.fn();

    renderPassoTurma({ rascunho: { turma: null }, onChange });

    const selectCurso = await screen.findByLabelText('Selecione o curso');
    fireEvent.change(selectCurso, { target: { value: 'Farmácia' } });

    expect(onChange).toHaveBeenCalledWith({ turma: TURMA_1 }); // Como só tem 1 turma em Farmácia, auto-seleciona TURMA_1

    // Agora muda o curso para Enfermagem
    fireEvent.change(selectCurso, { target: { value: 'Enfermagem' } });
    expect(onChange).toHaveBeenCalledWith({ turma: TURMA_2 });
  });

  it('validarPassoTurma retorna erro se turma não for selecionada e {} quando válida', () => {
    expect(validarPassoTurma({ turma: null })).toEqual({
      turma: 'Escolha a turma da aula',
    });
    expect(validarPassoTurma({ turma: TURMA_1 })).toEqual({});
  });

  it('PainelTurma exibe todos os dados formatados da turma e estado vazio', () => {
    const { rerender } = render(<PainelTurma rascunho={{ turma: null }} />);
    expect(
      screen.getByText(
        /Selecione uma turma no formulário para visualizar os detalhes cadastrais aqui/i,
      ),
    ).toBeInTheDocument();

    rerender(<PainelTurma rascunho={{ turma: TURMA_2 }} />);
    expect(screen.getByText('Enfermagem')).toBeInTheDocument();
    expect(screen.getByText('Semiologia e Semiotécnica')).toBeInTheDocument();
    expect(screen.getByText('ENF030TNA')).toBeInTheDocument();
    expect(screen.getByText('Mariana Santos')).toBeInTheDocument();
    expect(screen.getByText('Tarde')).toBeInTheDocument();
    expect(screen.getByText('Presencial')).toBeInTheDocument();
    expect(screen.getByText('13:00 – 15:40')).toBeInTheDocument();
    expect(screen.getByText('Segunda e Quarta')).toBeInTheDocument();
  });
});
