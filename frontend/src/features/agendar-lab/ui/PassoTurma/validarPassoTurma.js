export function validarPassoTurma(rascunho) {
  if (!rascunho?.modoTurmaManual) {
    if (!rascunho?.turma) {
      return { turma: 'Escolha a turma da aula' };
    }
    return {};
  }

  const erros = {};
  const turma = rascunho.turma || {};
  const nomeTurma = String(turma.turma ?? turma.codigo ?? '').trim();
  const curso = String(turma.curso ?? '').trim();
  const disciplina = String(turma.disciplina ?? '').trim();
  const qtd = Number(turma.qtd_alunos);

  if (!nomeTurma) {
    erros.turmaNome = 'Informe o nome ou código da turma';
  } else if (nomeTurma.length > 60) {
    erros.turmaNome = 'Turma deve ter no máximo 60 caracteres';
  }

  if (!curso) {
    erros.curso = 'Informe o curso';
  } else if (curso.length > 120) {
    erros.curso = 'Curso deve ter no máximo 120 caracteres';
  }

  if (disciplina.length > 120) {
    erros.disciplina = 'Disciplina deve ter no máximo 120 caracteres';
  }

  if (
    turma.qtd_alunos === '' ||
    turma.qtd_alunos == null ||
    !Number.isInteger(qtd) ||
    qtd < 1 ||
    qtd > 65535
  ) {
    erros.qtd_alunos = 'Informe uma quantidade inteira de alunos entre 1 e 65535';
  }

  return erros;
}
