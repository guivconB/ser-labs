import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getMinhasTurmas } from '@/entities/turma';
import { SessionContext } from '@/entities/user/model/SessionContext.js';
import { SelectField } from '@/shared/ui/Field';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { getUser } from '@/shared/lib';
import './PassoTurma.css';

function resolverCascata(
  turmas,
  cursoEscolhido,
  disciplinaEscolhida,
  periodoEscolhido,
  turmaIdEscolhido,
) {
  const cursos = Array.from(new Set(turmas.map((t) => t.curso).filter(Boolean))).sort();
  const curso = cursoEscolhido || (cursos.length === 1 ? cursos[0] : '');

  const turmasCurso = curso ? turmas.filter((t) => t.curso === curso) : [];
  const disciplinas = Array.from(
    new Set(turmasCurso.map((t) => t.disciplina).filter(Boolean)),
  ).sort();
  const disciplina = disciplinaEscolhida || (disciplinas.length === 1 ? disciplinas[0] : '');

  const turmasDisc = disciplina ? turmasCurso.filter((t) => t.disciplina === disciplina) : [];
  const periodos = Array.from(new Set(turmasDisc.map((t) => t.periodo).filter(Boolean))).sort();
  const periodo = periodoEscolhido || (periodos.length === 1 ? periodos[0] : '');

  const turmasFinais = periodo ? turmasDisc.filter((t) => t.periodo === periodo) : [];
  const turmaId = turmaIdEscolhido || (turmasFinais.length === 1 ? String(turmasFinais[0].id) : '');

  const turmaObj = turmasFinais.find((t) => String(t.id) === turmaId) || null;

  return {
    cursos,
    curso,
    disciplinas,
    disciplina,
    periodos,
    periodo,
    turmasFinais,
    turmaId,
    turmaObj,
  };
}

export function PassoTurma({ rascunho, onChange, dispatch, erros }) {
  const session = useContext(SessionContext);
  const user = session?.user || getUser();
  const userId = user?.id;

  const rascunhoRef = useRef(rascunho);
  useEffect(() => {
    rascunhoRef.current = rascunho;
  }, [rascunho]);

  const [turmas, setTurmas] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(userId));
  const [error, setError] = useState(null);

  const [cursoManual, setCursoManual] = useState('');
  const [disciplinaManual, setDisciplinaManual] = useState('');
  const [periodoManual, setPeriodoManual] = useState('');
  const [turmaIdManual, setTurmaIdManual] = useState('');

  // Se o rascunho tem turma, prioriza os dados dela
  const cursoBase = rascunho?.turma ? rascunho.turma.curso : cursoManual;
  const disciplinaBase = rascunho?.turma ? rascunho.turma.disciplina : disciplinaManual;
  const periodoBase = rascunho?.turma ? rascunho.turma.periodo : periodoManual;
  const turmaIdBase = rascunho?.turma ? String(rascunho.turma.id) : turmaIdManual;

  const notificarMudancaTurma = useCallback(
    (turmaObj) => {
      if (onChange) {
        onChange({ turma: turmaObj });
      } else {
        dispatch?.({ type: 'DEFINIR_TURMA', turma: turmaObj });
      }
    },
    [onChange, dispatch],
  );

  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    let ativo = true;
    getMinhasTurmas(userId)
      .then((data) => {
        if (!ativo) return;
        const lista = Array.isArray(data) ? data : [];
        setTurmas(lista);
        setLoading(false);

        // Se houver apenas 1 turma no total e o rascunho estiver vazio, auto-seleciona
        if (!rascunhoRef.current?.turma && lista.length === 1) {
          const unica = lista[0];
          notificarMudancaTurma(unica);
        }
      })
      .catch((err) => {
        if (!ativo) return;
        setError(err?.message || 'Não foi possível carregar as turmas.');
        setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [userId, notificarMudancaTurma]);

  const cascata = useMemo(() => {
    return resolverCascata(turmas, cursoBase, disciplinaBase, periodoBase, turmaIdBase);
  }, [turmas, cursoBase, disciplinaBase, periodoBase, turmaIdBase]);

  const opcoesCurso = useMemo(() => {
    return cascata.cursos.map((c) => ({ value: c, label: c }));
  }, [cascata.cursos]);

  const opcoesDisciplina = useMemo(() => {
    return cascata.disciplinas.map((d) => ({ value: d, label: d }));
  }, [cascata.disciplinas]);

  const opcoesPeriodo = useMemo(() => {
    return cascata.periodos.map((p) => ({ value: p, label: `${p} Período` }));
  }, [cascata.periodos]);

  const opcoesTurma = useMemo(() => {
    return cascata.turmasFinais.map((t) => ({
      value: String(t.id),
      label: `${t.codigo} (${t.qtd_alunos} alunos)`,
    }));
  }, [cascata.turmasFinais]);

  const handleCursoChange = (e) => {
    const novoCurso = e.target.value;
    setCursoManual(novoCurso);
    setDisciplinaManual('');
    setPeriodoManual('');
    setTurmaIdManual('');

    const res = resolverCascata(turmas, novoCurso, '', '', '');
    notificarMudancaTurma(res.turmaObj);
  };

  const handleDisciplinaChange = (e) => {
    const novaDisciplina = e.target.value;
    setDisciplinaManual(novaDisciplina);
    setPeriodoManual('');
    setTurmaIdManual('');

    const res = resolverCascata(turmas, cascata.curso, novaDisciplina, '', '');
    notificarMudancaTurma(res.turmaObj);
  };

  const handlePeriodoChange = (e) => {
    const novoPeriodo = e.target.value;
    setPeriodoManual(novoPeriodo);
    setTurmaIdManual('');

    const res = resolverCascata(turmas, cascata.curso, cascata.disciplina, novoPeriodo, '');
    notificarMudancaTurma(res.turmaObj);
  };

  const handleTurmaChange = (e) => {
    const novoId = e.target.value;
    setTurmaIdManual(novoId);

    const res = resolverCascata(turmas, cascata.curso, cascata.disciplina, cascata.periodo, novoId);
    notificarMudancaTurma(res.turmaObj);
  };

  if (loading) {
    return <LoadingState label="Carregando turmas..." count={4} />;
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          if (userId) {
            setLoading(true);
            setError(null);
            getMinhasTurmas(userId)
              .then((data) => {
                setTurmas(Array.isArray(data) ? data : []);
                setLoading(false);
              })
              .catch((err) => {
                setError(err?.message || 'Não foi possível carregar as turmas.');
                setLoading(false);
              });
          }
        }}
      />
    );
  }

  if (turmas.length === 0) {
    return (
      <EmptyState
        title="Você ainda não tem turmas cadastradas. Fale com a Coordenação."
        description=""
      />
    );
  }

  return (
    <div className="passo-turma">
      <div className="passo-turma__fields">
        {/* 1. Curso */}
        <div className="passo-turma__field-group">
          <span className="passo-turma__field-label">Curso</span>
          <SelectField
            id="select-curso"
            label="Selecione o curso"
            value={cascata.curso}
            options={opcoesCurso}
            onChange={handleCursoChange}
            error={erros?.turma && !cascata.curso ? erros.turma : undefined}
          />
        </div>

        {/* 2. Disciplina */}
        <div className="passo-turma__field-group">
          <span className="passo-turma__field-label">Disciplina</span>
          <SelectField
            id="select-disciplina"
            label="Selecione a disciplina"
            value={cascata.disciplina}
            options={opcoesDisciplina}
            onChange={handleDisciplinaChange}
            disabled={!cascata.curso || opcoesDisciplina.length === 0}
          />
        </div>

        {/* 3. Período */}
        <div className="passo-turma__field-group">
          <span className="passo-turma__field-label">Período</span>
          <SelectField
            id="select-periodo"
            label="Selecione o período"
            value={cascata.periodo}
            options={opcoesPeriodo}
            onChange={handlePeriodoChange}
            disabled={!cascata.disciplina || opcoesPeriodo.length === 0}
          />
        </div>

        {/* 4. Turma (Código) */}
        <div className="passo-turma__field-group">
          <span className="passo-turma__field-label">Turma (Código)</span>
          <SelectField
            id="select-turma"
            label="Selecione a turma"
            value={cascata.turmaId}
            options={opcoesTurma}
            onChange={handleTurmaChange}
            disabled={!cascata.periodo || opcoesTurma.length === 0}
            error={erros?.turma}
          />
        </div>
      </div>
    </div>
  );
}
