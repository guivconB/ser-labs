import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/turmaModel.js', () => ({
  findMine: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  findById: jest.fn(),
  remove: jest.fn(),
}));
jest.unstable_mockModule('../../../src/models/userModel.js', () => ({
  findById: jest.fn(),
}));

const turmaModel = await import('../../../src/models/turmaModel.js');
const userModel = await import('../../../src/models/userModel.js');
const turmaService = await import('../../../src/services/turmaServices.js');

const valido = {
  docente_id: '3',
  curso: ' Enfermagem ',
  disciplina: ' Anatomia ',
  periodo: '2026.2',
  turma: ' A ',
  qtd_alunos: '25',
  lider: ' Líder ',
  turno: 'NOITE',
  modalidade: 'Presencial',
  horario: '19:00',
  dias_semana: 'SEG',
};

describe('turmaServices', () => {
  it('normaliza uma turma válida', () => {
    expect(turmaService.validateTurma(valido)).toEqual({
      data: {
        docente_id: 3,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        periodo: '2026.2',
        turma: 'A',
        qtd_alunos: 25,
        lider: 'Líder',
        turno: 'NOITE',
        modalidade: 'Presencial',
        horario: '19:00',
        dias_semana: 'SEG',
      },
    });
  });

  it.each([
    [{ ...valido, docente_id: 0 }, 'docente_id'],
    [{ ...valido, curso: '' }, 'curso'],
    [{ ...valido, turma: '' }, 'turma'],
    [{ ...valido, qtd_alunos: 0 }, 'qtd_alunos'],
    [{ ...valido, turno: 'INVALIDO' }, 'turno'],
    [{ ...valido, ativo: 'sim' }, 'ativo'],
  ])('rejeita dados inválidos (%s)', (body, trecho) => {
    expect(turmaService.validateTurma(body).error).toMatch(new RegExp(trecho));
  });

  it('cria turma somente para docente existente e força ativo', async () => {
    userModel.findById.mockResolvedValue({ id: 3, perfil: 'DOCENTE' });
    turmaModel.create.mockResolvedValue({ id: 8 });

    await expect(turmaService.createTurma({ docente_id: 3, curso: 'TI' })).resolves.toEqual({
      id: 8,
    });
    expect(turmaModel.create).toHaveBeenCalledWith({ docente_id: 3, curso: 'TI', ativo: true });
  });

  it('rejeita criação e edição para usuário que não é docente', async () => {
    userModel.findById.mockResolvedValue({ id: 3, perfil: 'TECNICO' });

    await expect(turmaService.createTurma({ docente_id: 3 })).rejects.toMatchObject({
      code: 'INVALID_TURMA',
    });
    await expect(turmaService.updateTurma(8, { docente_id: 3 })).rejects.toMatchObject({
      code: 'INVALID_TURMA',
    });
  });

  it('preserva ativo na edição quando omitido', async () => {
    userModel.findById.mockResolvedValue({ id: 3, perfil: 'DOCENTE' });
    turmaModel.findById.mockResolvedValue({ id: 8, ativo: false });
    turmaModel.update.mockResolvedValue({ id: 8, ativo: false });

    await expect(turmaService.updateTurma(8, { docente_id: 3, curso: 'TI' })).resolves.toEqual({
      id: 8,
      ativo: false,
    });
    expect(turmaModel.update).toHaveBeenCalledWith(
      8,
      expect.objectContaining({ docente_id: 3, ativo: false }),
    );
  });

  it('delega consultas e remoção', async () => {
    turmaModel.findMine.mockResolvedValue(['mine']);
    turmaModel.findAll.mockResolvedValue(['all']);
    turmaModel.remove.mockResolvedValue(true);

    await expect(turmaService.getMinhasTurmas(3)).resolves.toEqual(['mine']);
    await expect(turmaService.getTurmas()).resolves.toEqual(['all']);
    await expect(turmaService.deleteTurma(8)).resolves.toBe(true);
  });
});
