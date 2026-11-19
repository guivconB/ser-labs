import { useEffect, useRef, useState } from 'react';
import { DIAS_SEMANA, MODALIDADES, TURNOS, createTurma, updateTurma } from '@/entities/turma';
import { timeToMinutes } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { SelectField, TextField } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import { Switch } from '@/shared/ui/Switch';
import { TimeRangePicker } from '@/shared/ui/TimeRangePicker';
import { useToast } from '@/shared/ui/Toast';

const OPCOES_TURNO = [
  { value: 'MANHA', label: TURNOS.MANHA },
  { value: 'TARDE', label: TURNOS.TARDE },
  { value: 'NOITE', label: TURNOS.NOITE },
];

const OPCOES_MODALIDADE = [
  { value: 'PRESENCIAL', label: MODALIDADES.PRESENCIAL },
  { value: 'HIBRIDA', label: MODALIDADES.HIBRIDA },
  { value: 'EAD', label: MODALIDADES.EAD },
];

const ORDEM_CAMPOS_ERRO = [
  { key: 'curso', id: 'turma-curso' },
  { key: 'disciplina', id: 'turma-disciplina' },
  { key: 'periodo', id: 'turma-periodo' },
  { key: 'codigo', id: 'turma-codigo' },
  { key: 'turno', id: 'turma-turno' },
  { key: 'modalidade', id: 'turma-modalidade' },
  { key: 'qtd_alunos', id: 'turma-qtd-alunos' },
  { key: 'dias_semana', id: 'turma-dia-SEG' },
  { key: 'horario', id: 'turma-horario-display' },
  { key: 'docente_id', id: 'turma-docente' },
  { key: 'lider', id: 'turma-lider' },
];

function TurmaFormContent({
  turma,
  docentes = [],
  docentesErro = false,
  todasTurmas = [],
  onClose,
  onSuccess,
  setLoadingParent,
  loadingParent,
}) {
  const toast = useToast();
  const alertRef = useRef(null);
  const isEdit = Boolean(turma);

  const [curso, setCurso] = useState(turma?.curso ?? '');
  const [disciplina, setDisciplina] = useState(turma?.disciplina ?? '');
  const [periodo, setPeriodo] = useState(turma?.periodo ?? '');
  const [codigo, setCodigo] = useState(turma?.codigo || turma?.turma || '');
  const [turno, setTurno] = useState(turma?.turno ?? '');
  const [modalidade, setModalidade] = useState(turma?.modalidade ?? 'PRESENCIAL');
  const [qtdAlunos, setQtdAlunos] = useState(
    turma?.qtd_alunos !== undefined ? String(turma.qtd_alunos) : '',
  );
  const [diasSemana, setDiasSemana] = useState(
    Array.isArray(turma?.dias_semana) ? turma.dias_semana : [],
  );
  const [horarioInicio, setHorarioInicio] = useState(turma?.horario_inicio ?? '');
  const [horarioFim, setHorarioFim] = useState(turma?.horario_fim ?? '');
  const [docenteId, setDocenteId] = useState(turma?.docente_id ? String(turma.docente_id) : '');
  const [lider, setLider] = useState(turma?.lider ?? '');
  const [ativa, setAtiva] = useState(turma?.ativa !== undefined ? Boolean(turma.ativa) : true);

  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);

  useEffect(() => {
    if (erroGeral && alertRef.current) {
      alertRef.current.focus();
    }
  }, [erroGeral]);

  function handleToggleDia(codigoDia) {
    setDiasSemana((prev) => {
      const existe = prev.includes(codigoDia);
      const novos = existe ? prev.filter((d) => d !== codigoDia) : [...prev, codigoDia];
      if (novos.length > 0) {
        setErros((err) => ({ ...err, dias_semana: undefined }));
      }
      return novos;
    });
  }

  function focarPrimeiroErro(novosErros) {
    for (const item of ORDEM_CAMPOS_ERRO) {
      if (novosErros[item.key]) {
        const elemento = document.getElementById(item.id);
        if (elemento && typeof elemento.focus === 'function') {
          elemento.focus();
          return;
        }
      }
    }
  }

  function validar() {
    const novosErros = {};

    const cursoLimpo = curso.trim();
    if (!cursoLimpo) {
      novosErros.curso = 'Informe o curso.';
    } else if (cursoLimpo.length > 120) {
      novosErros.curso = 'O curso deve ter no máximo 120 caracteres.';
    }

    const discLimpa = disciplina.trim();
    if (!discLimpa) {
      novosErros.disciplina = 'Informe a disciplina.';
    } else if (discLimpa.length > 120) {
      novosErros.disciplina = 'A disciplina deve ter no máximo 120 caracteres.';
    }

    const periodoLimpo = periodo.trim();
    if (!periodoLimpo) {
      novosErros.periodo = 'Informe o período (ex.: 3º período).';
    } else if (periodoLimpo.length > 30) {
      novosErros.periodo = 'O período deve ter no máximo 30 caracteres.';
    }

    const codigoLimpo = codigo.trim();
    if (!codigoLimpo) {
      novosErros.codigo = 'Informe o código da turma.';
    } else if (codigoLimpo.length > 60) {
      novosErros.codigo = 'O código deve ter no máximo 60 caracteres.';
    }

    if (!turno) {
      novosErros.turno = 'Selecione o turno.';
    }

    if (!modalidade) {
      novosErros.modalidade = 'Selecione a modalidade.';
    }

    const qtdNum = Number(qtdAlunos);
    if (!qtdAlunos || !Number.isSafeInteger(qtdNum) || qtdNum < 1) {
      novosErros.qtd_alunos = 'Informe uma quantidade válida de alunos (mínimo 1).';
    }

    if (!diasSemana || diasSemana.length === 0) {
      novosErros.dias_semana = 'Selecione ao menos um dia da semana.';
    }

    if (!horarioInicio || !horarioFim) {
      novosErros.horario = 'Informe o horário de início e término das aulas.';
    } else {
      const inicioMins = timeToMinutes(horarioInicio);
      const fimMins = timeToMinutes(horarioFim);
      if (inicioMins === null || fimMins === null || fimMins <= inicioMins) {
        novosErros.horario = 'O horário de término deve ser posterior ao horário de início.';
      }
    }

    const docIdNum = Number(docenteId);
    if (!docenteId || !Number.isSafeInteger(docIdNum) || docIdNum <= 0) {
      novosErros.docente_id = 'Selecione o docente responsável.';
    }

    if (lider && lider.trim().length > 120) {
      novosErros.lider = 'O nome do líder deve ter no máximo 120 caracteres.';
    }

    // Regra da PO: unicidade apenas da combinação Docente + Código + Disciplina na lista carregada
    if (
      !novosErros.codigo &&
      !novosErros.disciplina &&
      !novosErros.docente_id &&
      Array.isArray(todasTurmas)
    ) {
      const codNorm = codigoLimpo.toUpperCase();
      const discNorm = discLimpa.toLowerCase();
      const jaExisteCombinacao = todasTurmas.some(
        (t) =>
          (!turma || t.id !== turma.id) &&
          t.docente_id === docIdNum &&
          (t.codigo || t.turma || '').trim().toUpperCase() === codNorm &&
          (t.disciplina || '').trim().toLowerCase() === discNorm,
      );

      if (jaExisteCombinacao) {
        novosErros.codigo = 'Já existe uma turma cadastrada com este docente, código e disciplina.';
      }
    }

    setErros(novosErros);

    if (Object.keys(novosErros).length > 0) {
      focarPrimeiroErro(novosErros);
      return false;
    }

    return true;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErroGeral(null);

    if (!validar()) return;

    setLoadingParent(true);

    const payload = {
      curso: curso.trim(),
      disciplina: disciplina.trim(),
      periodo: periodo.trim(),
      codigo: codigo.trim().toUpperCase(),
      turma: codigo.trim().toUpperCase(),
      turno,
      modalidade,
      qtd_alunos: Number(qtdAlunos),
      dias_semana: diasSemana,
      horario_inicio: horarioInicio.trim(),
      horario_fim: horarioFim.trim(),
      docente_id: Number(docenteId),
      lider: lider.trim() || null,
      ativa,
    };

    try {
      if (isEdit) {
        const res = await updateTurma(turma.id, payload);
        toast.success('Turma atualizada com sucesso!');
        onSuccess?.(res);
        onClose?.();
      } else {
        const res = await createTurma(payload);
        toast.success('Turma criada com sucesso!');
        onSuccess?.(res);
        onClose?.();
      }
    } catch (error) {
      const msg = error?.message || 'Não foi possível salvar a turma.';
      setErroGeral(msg);

      // Mapeia erro de backend se identificar o campo correspondente
      const lower = msg.toLowerCase();
      const erroCampo = {};
      if (lower.includes('curso')) erroCampo.curso = msg;
      else if (lower.includes('turma') || lower.includes('código')) erroCampo.codigo = msg;
      else if (lower.includes('docente')) erroCampo.docente_id = msg;
      else if (lower.includes('qtd_alunos') || lower.includes('alunos')) erroCampo.qtd_alunos = msg;
      else if (lower.includes('turno')) erroCampo.turno = msg;
      else if (lower.includes('horario')) erroCampo.horario = msg;

      if (Object.keys(erroCampo).length > 0) {
        setErros((prev) => ({ ...prev, ...erroCampo }));
        focarPrimeiroErro(erroCampo);
      }
    } finally {
      setLoadingParent(false);
    }
  }

  const opcoesDocentes = docentes.map((d) => ({
    value: String(d.id),
    label: d.nome ? `${d.nome} (${d.email})` : d.email,
  }));

  return (
    <form id="form-turma" onSubmit={handleSubmit} noValidate className="gestao-turmas__form">
      {erroGeral && (
        <div ref={alertRef} tabIndex={-1} className="gestao-turmas__form-alert" role="alert">
          {erroGeral}
        </div>
      )}

      {docentesErro && (
        <div className="gestao-turmas__form-alert" role="alert">
          Não foi possível carregar a lista de docentes. Feche e abra o formulário novamente.
        </div>
      )}

      <div className="gestao-turmas__form-grid">
        <TextField
          id="turma-curso"
          label="Curso *"
          value={curso}
          maxLength={120}
          onChange={(e) => {
            setCurso(e.target.value);
            setErros((prev) => ({ ...prev, curso: undefined }));
          }}
          error={erros.curso}
          disabled={loadingParent}
          required
        />

        <TextField
          id="turma-disciplina"
          label="Disciplina *"
          value={disciplina}
          maxLength={120}
          onChange={(e) => {
            setDisciplina(e.target.value);
            setErros((prev) => ({ ...prev, disciplina: undefined }));
          }}
          error={erros.disciplina}
          disabled={loadingParent}
          required
        />
      </div>

      <div className="gestao-turmas__form-grid">
        <TextField
          id="turma-codigo"
          label="Código da turma (ex.: FAR060NNA) *"
          value={codigo}
          maxLength={60}
          onChange={(e) => {
            setCodigo(e.target.value);
            setErros((prev) => ({ ...prev, codigo: undefined }));
          }}
          error={erros.codigo}
          disabled={loadingParent}
          required
        />

        <TextField
          id="turma-periodo"
          label="Período (ex.: 3º período) *"
          value={periodo}
          maxLength={30}
          onChange={(e) => {
            setPeriodo(e.target.value);
            setErros((prev) => ({ ...prev, periodo: undefined }));
          }}
          error={erros.periodo}
          disabled={loadingParent}
          required
        />
      </div>

      <div className="gestao-turmas__form-grid">
        <SelectField
          id="turma-turno"
          label="Turno *"
          options={OPCOES_TURNO}
          value={turno}
          onChange={(e) => {
            setTurno(e.target.value);
            setErros((prev) => ({ ...prev, turno: undefined }));
          }}
          error={erros.turno}
          disabled={loadingParent}
          required
        />

        <SelectField
          id="turma-modalidade"
          label="Modalidade *"
          options={OPCOES_MODALIDADE}
          value={modalidade}
          onChange={(e) => {
            setModalidade(e.target.value);
            setErros((prev) => ({ ...prev, modalidade: undefined }));
          }}
          error={erros.modalidade}
          disabled={loadingParent}
          required
        />
      </div>

      <div className="gestao-turmas__form-grid">
        <TextField
          id="turma-qtd-alunos"
          label="Quantidade de alunos *"
          type="number"
          min="1"
          value={qtdAlunos}
          onChange={(e) => {
            setQtdAlunos(e.target.value);
            setErros((prev) => ({ ...prev, qtd_alunos: undefined }));
          }}
          error={erros.qtd_alunos}
          disabled={loadingParent}
          required
        />

        <SelectField
          id="turma-docente"
          label="Docente responsável *"
          options={opcoesDocentes}
          value={docenteId}
          onChange={(e) => {
            setDocenteId(e.target.value);
            setErros((prev) => ({ ...prev, docente_id: undefined }));
          }}
          error={
            erros.docente_id ??
            (docentesErro ? 'Não foi possível carregar a lista de docentes.' : undefined)
          }
          disabled={loadingParent || docentesErro}
          required
        />
      </div>

      <fieldset className="gestao-turmas__dias-fieldset">
        <legend className="gestao-turmas__dias-legend">Dias da semana *</legend>
        <div className="gestao-turmas__dias-grid" role="group" aria-label="Dias da semana">
          {Object.entries(DIAS_SEMANA).map(([cod, label]) => {
            const checked = diasSemana.includes(cod);
            return (
              <label
                key={cod}
                className={`gestao-turmas__dia-checkbox ${
                  checked ? 'gestao-turmas__dia-checkbox--checked' : ''
                }`}
              >
                <input
                  id={`turma-dia-${cod}`}
                  type="checkbox"
                  value={cod}
                  checked={checked}
                  onChange={() => handleToggleDia(cod)}
                  disabled={loadingParent}
                />
                <span>{label}</span>
              </label>
            );
          })}
        </div>
        {erros.dias_semana && (
          <p className="ui-field__error" role="alert" style={{ marginTop: '8px' }}>
            {erros.dias_semana}
          </p>
        )}
      </fieldset>

      <TimeRangePicker
        id="turma-horario"
        label="Horário das aulas *"
        value={{ inicio: horarioInicio, fim: horarioFim }}
        onChange={({ inicio, fim }) => {
          setHorarioInicio(inicio || '');
          setHorarioFim(fim || '');
          setErros((prev) => ({ ...prev, horario: undefined }));
        }}
        error={erros.horario}
        disabled={loadingParent}
      />

      <TextField
        id="turma-lider"
        label="Líder da turma (opcional)"
        value={lider}
        maxLength={120}
        onChange={(e) => {
          setLider(e.target.value);
          setErros((prev) => ({ ...prev, lider: undefined }));
        }}
        error={erros.lider}
        disabled={loadingParent}
      />

      {isEdit && (
        <Switch
          id="turma-ativa"
          label="Turma ativa"
          description="Turmas inativas não ficam disponíveis para agendamento no Wizard."
          checked={ativa}
          onChange={setAtiva}
          disabled={loadingParent}
        />
      )}
    </form>
  );
}

export function TurmaModal({
  open,
  onClose,
  turma,
  docentes = [],
  docentesErro = false,
  todasTurmas = [],
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const isEdit = Boolean(turma);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={isEdit ? 'Editar turma' : 'Nova turma'}
      size="md"
      closeOnBackdrop={!loading}
      footer={
        <div className="gestao-turmas__modal-actions">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button form="form-turma" type="submit" variant="primary" loading={loading}>
            {isEdit ? 'Salvar alterações' : 'Criar turma'}
          </Button>
        </div>
      }
    >
      <TurmaFormContent
        key={turma?.id ?? 'nova'}
        turma={turma}
        docentes={docentes}
        docentesErro={docentesErro}
        todasTurmas={todasTurmas}
        onClose={onClose}
        onSuccess={onSuccess}
        loadingParent={loading}
        setLoadingParent={setLoading}
      />
    </Modal>
  );
}
