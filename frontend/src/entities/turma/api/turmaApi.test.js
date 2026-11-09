import { getMinhasTurmas } from './turmaApi.js';

describe('API mockada de turmas', () => {
  it('retorna a lista de turmas com detalhes pedagógicos', async () => {
    const turmas = await getMinhasTurmas();

    expect(turmas.length).toBeGreaterThan(0);
    expect(
      turmas.every((t) => t.curso && t.disciplina && t.periodo && t.turma && t.qtd_alunos > 0),
    ).toBe(true);

    const primeira = turmas[0];
    expect(primeira).toHaveProperty('lider');
    expect(primeira).toHaveProperty('turno');
    expect(primeira).toHaveProperty('modalidade');
    expect(primeira).toHaveProperty('horario');
    expect(primeira).toHaveProperty('dias');
  });
});
