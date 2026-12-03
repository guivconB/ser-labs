import { useEffect, useRef, useState } from 'react';
import { getAreas } from '@/entities/area';
import { PERFIL_LABEL, PERFIS, getMeuPerfil, updateOwnProfile, useSession } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { SelectField, TextField } from '@/shared/ui/Field';
import { ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';

const TURNO_LABEL = Object.freeze({ MANHA: 'Manhã', TARDE: 'Tarde', NOITE: 'Noite' });
const TURNOS_VALIDOS = Object.freeze(['MANHA', 'TARDE', 'NOITE']);
const OPCOES_TURNO = Object.freeze([
  { value: '', label: 'Não informado' },
  { value: 'MANHA', label: 'Manhã' },
  { value: 'TARDE', label: 'Tarde' },
  { value: 'NOITE', label: 'Noite' },
]);
const SEM_VALOR = '—';

const MAX_NOME = 120;
const MAX_MATRICULA = 30; // usuarios.matricula VARCHAR(30)
const MAX_CURSO = 120;
const MAX_SETOR = 80; // usuarios.setor VARCHAR(80)
const ORDEM_CAMPOS = ['nome', 'matricula', 'curso_vinculado', 'setor', 'turno'];

// Campos que dependem do perfil: Docente tem curso, Técnico tem turno e área, Coordenação tem setor
function montarCampos(perfil, areaNome) {
  const campos = [
    { rotulo: 'Nome', valor: perfil.nome },
    { rotulo: 'E-mail', valor: perfil.email },
    { rotulo: 'Perfil', valor: PERFIL_LABEL[perfil.perfil] ?? perfil.perfil },
    { rotulo: 'Matrícula', valor: perfil.matricula },
  ];

  if (perfil.perfil === PERFIS.DOCENTE) {
    campos.push({ rotulo: 'Curso vinculado', valor: perfil.curso_vinculado });
  }
  if (perfil.perfil === PERFIS.COORDENACAO) {
    campos.push({ rotulo: 'Setor', valor: perfil.setor });
  }
  if (perfil.perfil === PERFIS.TECNICO) {
    campos.push(
      { rotulo: 'Turno', valor: TURNO_LABEL[perfil.turno] ?? perfil.turno },
      { rotulo: 'Área', valor: areaNome },
    );
  }

  return campos;
}

function montarCamposSomenteLeitura(perfil, areaNome) {
  const campos = [
    { rotulo: 'E-mail', valor: perfil.email },
    { rotulo: 'Perfil', valor: PERFIL_LABEL[perfil.perfil] ?? perfil.perfil },
  ];

  if (perfil.perfil === PERFIS.TECNICO) {
    campos.push({ rotulo: 'Área', valor: areaNome });
  }

  return campos;
}

function valoresIniciais(perfil) {
  return {
    nome: perfil.nome ?? '',
    matricula: perfil.matricula ?? '',
    curso_vinculado: perfil.curso_vinculado ?? '',
    setor: perfil.setor ?? '',
    turno: perfil.turno ?? '',
  };
}

function validarFormulario(values, perfilTipo) {
  const erros = {};
  const nome = values.nome.trim();
  const matricula = values.matricula.trim();

  if (!nome) {
    erros.nome = 'Informe seu nome.';
  } else if (nome.length > MAX_NOME) {
    erros.nome = `O nome deve ter no máximo ${MAX_NOME} caracteres.`;
  }

  if (matricula.length > MAX_MATRICULA) {
    erros.matricula = `A matrícula deve ter no máximo ${MAX_MATRICULA} caracteres.`;
  }

  if (perfilTipo === PERFIS.DOCENTE && values.curso_vinculado.trim().length > MAX_CURSO) {
    erros.curso_vinculado = `O curso vinculado deve ter no máximo ${MAX_CURSO} caracteres.`;
  }

  if (perfilTipo === PERFIS.COORDENACAO && values.setor.trim().length > MAX_SETOR) {
    erros.setor = `O setor deve ter no máximo ${MAX_SETOR} caracteres.`;
  }

  if (perfilTipo === PERFIS.TECNICO && values.turno && !TURNOS_VALIDOS.includes(values.turno)) {
    erros.turno = 'Selecione um turno válido.';
  }

  return erros;
}

function montarPayload(values, perfilTipo) {
  const payload = {
    nome: values.nome.trim(),
    matricula: values.matricula.trim() || null,
  };

  if (perfilTipo === PERFIS.DOCENTE) {
    payload.curso_vinculado = values.curso_vinculado.trim() || null;
  } else if (perfilTipo === PERFIS.COORDENACAO) {
    payload.setor = values.setor.trim() || null;
  } else if (perfilTipo === PERFIS.TECNICO) {
    payload.turno = values.turno || null;
  }

  return payload;
}

function mapearErroApi(error) {
  const message = error?.message || 'Não foi possível salvar seus dados. Tente novamente.';

  if (error?.status === 409 || /matr[ií]cula/i.test(message)) {
    return { field: 'matricula', message };
  }
  if (/\bnome\b/i.test(message)) {
    return { field: 'nome', message };
  }
  if (/curso_vinculado|curso vinculado/i.test(message)) {
    return { field: 'curso_vinculado', message };
  }
  if (/\bsetor\b/i.test(message)) {
    return { field: 'setor', message };
  }
  if (/\bturno\b/i.test(message)) {
    return { field: 'turno', message };
  }

  return { field: null, message };
}

// Só o Técnico mostra a área; se a lista de áreas falhar, o resto dos dados continua aparecendo
async function buscarNomeDaArea(perfil) {
  if (perfil.perfil !== PERFIS.TECNICO || !perfil.area_id) return null;

  try {
    const areas = await getAreas();
    const area = (Array.isArray(areas) ? areas : []).find(
      (item) => Number(item.id) === Number(perfil.area_id),
    );
    return area?.nome ?? `Área nº ${perfil.area_id}`;
  } catch {
    return `Área nº ${perfil.area_id}`;
  }
}

export function MeusDados() {
  const toast = useToast();
  const { updateSessionUser } = useSession();

  const [dados, setDados] = useState(null);
  const [error, setError] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  const [editando, setEditando] = useState(false);
  const [values, setValues] = useState({
    nome: '',
    matricula: '',
    curso_vinculado: '',
    setor: '',
    turno: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [focusRequestId, setFocusRequestId] = useState(0);

  const fieldRefs = useRef({});
  const focusTargetRef = useRef(null);
  const submitErrorRef = useRef(null);
  const editarBtnRef = useRef(null);
  const devolverFocoEditarRef = useRef(false);

  useEffect(() => {
    let active = true;

    getMeuPerfil()
      .then(async (perfil) => {
        const areaNome = await buscarNomeDaArea(perfil);
        if (!active) return;
        setDados({ perfil, areaNome });
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Não foi possível carregar seus dados.');
      });

    return () => {
      active = false;
    };
  }, [tentativa]);

  useEffect(() => {
    if (editando) {
      fieldRefs.current.nome?.focus();
    } else if (devolverFocoEditarRef.current) {
      devolverFocoEditarRef.current = false;
      editarBtnRef.current?.focus();
    }
  }, [editando]);

  useEffect(() => {
    if (!editando || saving || !focusTargetRef.current) return;

    const alvo = focusTargetRef.current;
    focusTargetRef.current = null;
    if (alvo === '__submit__') {
      submitErrorRef.current?.focus();
    } else {
      fieldRefs.current[alvo]?.focus();
    }
  }, [editando, saving, focusRequestId]);

  function agendarFoco(alvo) {
    focusTargetRef.current = alvo;
    setFocusRequestId((atual) => atual + 1);
  }

  function tentarDeNovo() {
    setDados(null);
    setError(null);
    setTentativa((atual) => atual + 1);
  }

  function iniciarEdicao() {
    if (!dados) return;
    setValues(valoresIniciais(dados.perfil));
    setFieldErrors({});
    setSubmitError('');
    setEditando(true);
  }

  function cancelarEdicao() {
    devolverFocoEditarRef.current = true;
    setFieldErrors({});
    setSubmitError('');
    setEditando(false);
  }

  function handleChange(campo) {
    return (event) => {
      const novoValor = event.target.value;
      setValues((atual) => ({ ...atual, [campo]: novoValor }));
      setFieldErrors((atual) => ({ ...atual, [campo]: undefined }));
      setSubmitError('');
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!dados) return;

    const perfilTipo = dados.perfil.perfil;
    const errosValidacao = validarFormulario(values, perfilTipo);
    setFieldErrors(errosValidacao);
    setSubmitError('');

    const primeiroCampoComErro = ORDEM_CAMPOS.find((campo) => errosValidacao[campo]);
    if (primeiroCampoComErro) {
      agendarFoco(primeiroCampoComErro);
      return;
    }

    const payload = montarPayload(values, perfilTipo);
    setSaving(true);

    try {
      const response = await updateOwnProfile(payload);
      const atualizado = response?.data ?? { ...dados.perfil, ...payload };
      const proximoPerfil = { ...dados.perfil, ...atualizado };

      setDados((atual) => (atual ? { ...atual, perfil: proximoPerfil } : atual));
      updateSessionUser({
        nome: proximoPerfil.nome,
        matricula: proximoPerfil.matricula ?? null,
        curso_vinculado: proximoPerfil.curso_vinculado ?? null,
        setor: proximoPerfil.setor ?? null,
        turno: proximoPerfil.turno ?? null,
      });

      devolverFocoEditarRef.current = true;
      setEditando(false);
      setFieldErrors({});
      setSubmitError('');
      toast.success('Dados atualizados com sucesso!');
    } catch (err) {
      const { field, message } = mapearErroApi(err);
      if (field) {
        setFieldErrors({ [field]: message });
        agendarFoco(field);
      } else {
        setSubmitError(message);
        agendarFoco('__submit__');
      }
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return <ErrorState message={error} onRetry={tentarDeNovo} />;
  }

  if (!dados) {
    return <LoadingState label="Carregando seus dados..." count={2} />;
  }

  if (editando) {
    const perfilTipo = dados.perfil.perfil;

    return (
      <div className="minha-conta__edicao">
        <dl
          className="minha-conta__dados minha-conta__dados--somente-leitura"
          aria-label="Dados não editáveis"
        >
          {montarCamposSomenteLeitura(dados.perfil, dados.areaNome).map(({ rotulo, valor }) => (
            <div key={rotulo} className="minha-conta__dado">
              <dt>{rotulo}</dt>
              <dd>{valor || SEM_VALOR}</dd>
            </div>
          ))}
        </dl>

        <p className="minha-conta__aviso">E-mail e perfil não podem ser alterados por aqui.</p>

        <form className="minha-conta__form" onSubmit={handleSubmit} noValidate>
          <TextField
            id="meus-dados-nome"
            label="Nome"
            showLabel
            name="nome"
            autoComplete="name"
            required
            value={values.nome}
            error={fieldErrors.nome}
            disabled={saving}
            onChange={handleChange('nome')}
            ref={(el) => {
              fieldRefs.current.nome = el;
            }}
          />

          <TextField
            id="meus-dados-matricula"
            label="Matrícula"
            showLabel
            name="matricula"
            value={values.matricula}
            error={fieldErrors.matricula}
            disabled={saving}
            onChange={handleChange('matricula')}
            ref={(el) => {
              fieldRefs.current.matricula = el;
            }}
          />

          {perfilTipo === PERFIS.DOCENTE && (
            <TextField
              id="meus-dados-curso"
              label="Curso vinculado"
              showLabel
              name="curso_vinculado"
              value={values.curso_vinculado}
              error={fieldErrors.curso_vinculado}
              disabled={saving}
              onChange={handleChange('curso_vinculado')}
              ref={(el) => {
                fieldRefs.current.curso_vinculado = el;
              }}
            />
          )}

          {perfilTipo === PERFIS.COORDENACAO && (
            <TextField
              id="meus-dados-setor"
              label="Setor"
              showLabel
              name="setor"
              value={values.setor}
              error={fieldErrors.setor}
              disabled={saving}
              onChange={handleChange('setor')}
              ref={(el) => {
                fieldRefs.current.setor = el;
              }}
            />
          )}

          {perfilTipo === PERFIS.TECNICO && (
            <SelectField
              id="meus-dados-turno"
              label="Turno"
              showLabel
              name="turno"
              options={OPCOES_TURNO}
              value={values.turno}
              error={fieldErrors.turno}
              disabled={saving}
              onChange={handleChange('turno')}
              ref={(el) => {
                fieldRefs.current.turno = el;
              }}
            />
          )}

          {submitError && (
            <p ref={submitErrorRef} className="minha-conta__erro" role="alert" tabIndex={-1}>
              {submitError}
            </p>
          )}

          <div className="minha-conta__acoes">
            <Button type="submit" loading={saving} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
            <Button type="button" variant="outline" onClick={cancelarEdicao} disabled={saving}>
              Cancelar
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <dl className="minha-conta__dados">
        {montarCampos(dados.perfil, dados.areaNome).map(({ rotulo, valor }) => (
          <div key={rotulo} className="minha-conta__dado">
            <dt>{rotulo}</dt>
            <dd>{valor || SEM_VALOR}</dd>
          </div>
        ))}
      </dl>
      <p className="minha-conta__aviso">E-mail e perfil só podem ser alterados pela Coordenação.</p>
      <div className="minha-conta__acoes">
        <Button ref={editarBtnRef} type="button" variant="outline" onClick={iniciarEdicao}>
          Editar dados
        </Button>
      </div>
    </>
  );
}
