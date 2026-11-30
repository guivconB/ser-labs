import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/turmaModel.js', () => ({
  findMine: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/userModel.js', () => ({
  findById: jest.fn(),
  findByEmail: jest.fn(),
  findUserUnitLink: jest.fn(),
}));

const turmaModel = await import('../../../src/models/turmaModel.js');
const userModel = await import('../../../src/models/userModel.js');
const turmaServices = await import('../../../src/services/turmaServices.js');

describe('turmaServices.importTurmasFromCsv', () => {
  it('importa turmas válidas por docente_email e reporta linhas inválidas', async () => {
    userModel.findByEmail.mockResolvedValue({
      id: 10,
      perfil: 'DOCENTE',
      unidade_id: 1,
    });
    userModel.findById.mockResolvedValue({
      id: 10,
      perfil: 'DOCENTE',
      unidade_id: 1,
    });
    userModel.findUserUnitLink.mockResolvedValue({
      perfil: 'DOCENTE',
      unidade_id: 1,
    });
    turmaModel.create.mockResolvedValue({ id: 99, curso: 'Enfermagem', turma: 'ENF-1' });

    const csv = [
      'docente_email,curso,turma,qtd_alunos,disciplina,turno',
      'docente@serlabs.edu.br,Enfermagem,ENF-1,30,Anatomia,MANHA',
      'docente@serlabs.edu.br,,ENF-2,25,Fisiologia,TARDE',
    ].join('\n');

    const result = await turmaServices.importTurmasFromCsv(Buffer.from(csv, 'utf8'), {
      unidade_id: 1,
    });

    expect(result.criados).toBe(1);
    expect(result.erros).toEqual([{ linha: 3, motivo: 'curso é obrigatório' }]);
  });

  it('rejeita arquivo vazio com INVALID_CSV', async () => {
    await expect(
      turmaServices.importTurmasFromCsv(Buffer.from('   ', 'utf8')),
    ).rejects.toMatchObject({
      code: 'INVALID_CSV',
    });
    await expect(turmaServices.importTurmasFromCsv(null)).rejects.toMatchObject({
      code: 'INVALID_CSV',
    });
    await expect(
      turmaServices.importTurmasFromCsv(Buffer.from('docente_id,curso,turma,qtd_alunos\n', 'utf8')),
    ).rejects.toMatchObject({
      code: 'INVALID_CSV',
    });
  });

  it('reporta docente não encontrado por e-mail e erro de modelo sem interromper lote', async () => {
    userModel.findByEmail.mockResolvedValueOnce(null);
    userModel.findById.mockResolvedValueOnce({ id: 10, perfil: 'DOCENTE', unidade_id: 1 });
    userModel.findUserUnitLink.mockResolvedValueOnce({ perfil: 'DOCENTE', unidade_id: 1 });
    turmaModel.create.mockRejectedValueOnce(new Error('Falha inesperada'));

    const csv = [
      'docente_id,docente_email,curso,turma,qtd_alunos',
      ',naoexiste@serlabs.edu.br,TI,TI-1,20',
      '10,,TI,TI-2,25',
    ].join('\n');

    const result = await turmaServices.importTurmasFromCsv(Buffer.from(csv, 'utf8'), {
      unidade_id: 1,
    });

    expect(result.criados).toBe(0);
    expect(result.erros).toHaveLength(2);
  });
});
