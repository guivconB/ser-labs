import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImportarTurmasModal } from './ImportarTurmasModal.jsx';
import * as turmaEntity from '@/entities/turma';

jest.mock('@/entities/turma', () => {
  const actual = jest.requireActual('@/entities/turma');
  return {
    ...actual,
    importTurmasCsv: jest.fn(),
  };
});

describe('ImportarTurmasModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exibe prévia do CSV antes de confirmar a importação', async () => {
    turmaEntity.importTurmasCsv.mockResolvedValue({ criados: 1, erros: [] });
    const onSuccess = jest.fn();

    render(<ImportarTurmasModal open onClose={jest.fn()} onSuccess={onSuccess} />);

    const file = new File(
      ['docente_email,curso,turma,qtd_alunos\ndocente@serlabs.edu.br,Enfermagem,ENF-1,30'],
      'turmas.csv',
      { type: 'text/csv' },
    );
    file.text = async () =>
      'docente_email,curso,turma,qtd_alunos\ndocente@serlabs.edu.br,Enfermagem,ENF-1,30';

    const input = screen.getByLabelText(/Arquivo CSV/i);
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText(/Prévia \(1 linha encontradas\)/i)).toBeInTheDocument();
    expect(screen.getByText('ENF-1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirmar importação/i }));

    await waitFor(() => {
      expect(turmaEntity.importTurmasCsv).toHaveBeenCalledWith(file);
    });
    expect(await screen.findByText(/turma\(s\) importada\(s\) com sucesso/i)).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalled();
  });
});
