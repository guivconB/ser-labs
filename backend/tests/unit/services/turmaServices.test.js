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
    // Tipos errados: antes viravam TypeError (500) ou passavam convertidos.
    [{ ...valido, docente_id: true }, 'docente_id'],
    [{ ...valido, docente_id: '3abc' }, 'docente_id'],
    [{ ...valido, docente_id: 2.5 }, 'docente_id'],
    [{ ...valido, curso: 42 }, 'curso deve ser um texto'],
    [{ ...valido, disciplina: 42 }, 'disciplina deve ser um texto'],
    [{ ...valido, lider: ['a'] }, 'lider deve ser um texto'],
    [{ ...valido, qtd_alunos: '1.5' }, 'qtd_alunos'],
    [{ ...valido, qtd_alunos: true }, 'qtd_alunos'],
    // Limites das colunas: antes estouravam no MySQL (500).
    [{ ...valido, curso: 'x'.repeat(121) }, 'curso deve ter no máximo 120'],
    [{ ...valido, turma: 'x'.repeat(61) }, 'turma deve ter no máximo 60'],
    [{ ...valido, periodo: 'x'.repeat(31) }, 'periodo deve ter no máximo 30'],
    [{ ...valido, dias_semana: 'x'.repeat(61) }, 'dias_semana deve ter no máximo 60'],
    [{ ...valido, qtd_alunos: 65_536 }, 'qtd_alunos'],
  ])('rejeita dados inválidos (%s)', (body, trecho) => {
    expect(turmaService.validateTurma(body).error).toMatch(new RegExp(trecho));
  });

  it.each([null, undefined, 'texto', [valido]])('rejeita corpo que não é objeto (%p)', (body) => {
    expect(turmaService.validateTurma(body).error).toBe('Dados da turma inválidos');
  });

  it('aceita os limites exatos das colunas e campos opcionais vazios como null', () => {
    const { data, error } = turmaService.validateTurma({
      ...valido,
      curso: 'x'.repeat(120),
      turma: 'x'.repeat(60),
      qtd_alunos: 65_535,
      disciplina: '   ',
      lider: null,
    });
    expect(error).toBeUndefined();
    expect(data.curso).toHaveLength(120);
    expect(data.qtd_alunos).toBe(65_535);
    expect(data.disciplina).toBeNull();
    expect(data.lider).toBeNull();
  });

  it('isValidTurmaId só aceita inteiro positivo', () => {
    expect(turmaService.isValidTurmaId(1)).toBe(true);
    for (const id of [0, -1, 1.5, Number.NaN, '1']) {
      expect(turmaService.isValidTurmaId(id)).toBe(false);
    }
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

  it('rejeita criação e edição para docente de outra unidade', async () => {
    userModel.findById.mockResolvedValue({ id: 3, perfil: 'DOCENTE', unidade_id: 2 });

    await expect(
      turmaService.createTurma({ docente_id: 3, curso: 'TI', unidade_id: 1 }),
    ).rejects.toMatchObject({
      code: 'INVALID_TURMA',
      message: 'docente_id deve corresponder a um Docente vinculado a esta unidade',
    });

    await expect(turmaService.updateTurma(8, { docente_id: 3 }, 1)).rejects.toMatchObject({
      code: 'INVALID_TURMA',
      message: 'docente_id deve corresponder a um Docente vinculado a esta unidade',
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
