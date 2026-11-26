import { MODALIDADES, TURNOS } from '@/entities/turma';
import './PassoTurma.css';

const DIAS_NOMES = {
  SEG: 'Segunda',
  TER: 'Terça',
  QUA: 'Quarta',
  QUI: 'Quinta',
  SEX: 'Sexta',
  SAB: 'Sábado',
  DOM: 'Domingo',
};

function formatarDiasSemanaExtenso(dias) {
  if (!Array.isArray(dias) || dias.length === 0) return 'Não informado';
  const nomes = dias.map((d) => DIAS_NOMES[d] || d);
  if (nomes.length === 1) return nomes[0];
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`;
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

export function PainelTurma({ rascunho }) {
  const turma = rascunho?.turma;

  if (!turma) {
    return (
      <div className="painel-turma painel-turma--empty">
        <h4 className="painel-turma__title">Detalhes da turma</h4>
        <p className="painel-turma__hint">
          {rascunho?.modoTurmaManual
            ? 'Preencha os dados da turma ao lado para visualizar o resumo aqui.'
            : 'Selecione uma turma no formulário para visualizar os detalhes cadastrais aqui.'}
        </p>
      </div>
    );
  }

  if (turma.manual) {
    return (
      <div className="painel-turma">
        <h4 className="painel-turma__title">Detalhes da turma (manual)</h4>

        <dl className="painel-turma__dl">
          <div className="painel-turma__item">
            <dt>Turma</dt>
            <dd>{turma.turma || turma.codigo || '—'}</dd>
          </div>

          <div className="painel-turma__item">
            <dt>Curso</dt>
            <dd>{turma.curso || '—'}</dd>
          </div>

          <div className="painel-turma__item">
            <dt>Disciplina</dt>
            <dd>{turma.disciplina || 'Não informada'}</dd>
          </div>

          <div className="painel-turma__item">
            <dt>Qtd. de alunos</dt>
            <dd>{turma.qtd_alunos ? `${turma.qtd_alunos} alunos` : '—'}</dd>
          </div>
        </dl>
      </div>
    );
  }

  const turnoFormatado = TURNOS[turma.turno] || turma.turno;
  const modalidadeFormatada = MODALIDADES[turma.modalidade] || 'Presencial';
  const diasExtenso = formatarDiasSemanaExtenso(turma.dias_semana);
  const horario =
    turma.horario_inicio && turma.horario_fim
      ? `${turma.horario_inicio} – ${turma.horario_fim}`
      : 'Não informado';

  return (
    <div className="painel-turma">
      <h4 className="painel-turma__title">Detalhes da turma</h4>

      <dl className="painel-turma__dl">
        <div className="painel-turma__item">
          <dt>Curso</dt>
          <dd>{turma.curso}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Disciplina</dt>
          <dd>{turma.disciplina}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Código da Turma</dt>
          <dd>
            <code>{turma.codigo}</code>
          </dd>
        </div>

        <div className="painel-turma__item">
          <dt>Período</dt>
          <dd>{turma.periodo}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Qtd. de alunos</dt>
          <dd>
            {turma.qtd_alunos} alunos
            <span className="painel-turma__subtext"> (capacidade definida no cadastro)</span>
          </dd>
        </div>

        <div className="painel-turma__item">
          <dt>Líder da turma</dt>
          <dd>{turma.lider || 'Não informado'}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Turno</dt>
          <dd>{turnoFormatado}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Modalidade</dt>
          <dd>{modalidadeFormatada}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Horário</dt>
          <dd>{horario}</dd>
        </div>

        <div className="painel-turma__item">
          <dt>Dias da semana</dt>
          <dd>{diasExtenso}</dd>
        </div>
      </dl>
    </div>
  );
}
