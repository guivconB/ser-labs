import { useEffect, useMemo, useRef, useState } from 'react';
import { TURNOS, deactivateTurma, listTurmas, reativarTurma } from '@/entities/turma';
import { listUsers } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import { TurmaModal } from './TurmaModal.jsx';
import { ImportarTurmasModal } from './ImportarTurmasModal.jsx';
import './GestaoTurmas.css';

const FILTROS_TURNO = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'MANHA', label: 'Manhã' },
  { value: 'TARDE', label: 'Tarde' },
  { value: 'NOITE', label: 'Noite' },
];

const FILTROS_SITUACAO = [
  { value: 'ATIVAS', label: 'Ativas' },
  { value: 'INATIVAS', label: 'Inativas' },
  { value: 'TODAS', label: 'Todas' },
];

export function GestaoTurmas() {
  const toast = useToast();

  const [turmas, setTurmas] = useState(null);
  const [loadingInicial, setLoadingInicial] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  // Lista de docentes para vincular na turma e exibir na tabela
  const [docentes, setDocentes] = useState([]);
  const [docentesErro, setDocentesErro] = useState(false);
  const [docentesLookup, setDocentesLookup] = useState(new Map());

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroTurno, setFiltroTurno] = useState('TODOS');
  const [filtroSituacao, setFiltroSituacao] = useState('ATIVAS');

  // Modais e diálogos
  const [modalTurmaAberto, setModalTurmaAberto] = useState(false);
  const [modalImportarAberto, setModalImportarAberto] = useState(false);
  const [turmaEmEdicao, setTurmaEmEdicao] = useState(null);
  const [turmaParaDesativar, setTurmaParaDesativar] = useState(null);
  const [desativando, setDesativando] = useState(false);
  const [reativandoId, setReativandoId] = useState(null);
  const [focoAposAcao, setFocoAposAcao] = useState(null);

  const buscaInputRef = useRef(null);
  const listaContainerRef = useRef(null);
  const editButtonsTableRef = useRef({});
  const editButtonsCardRef = useRef({});

  // Carrega a lista de docentes uma vez
  useEffect(() => {
    let cancelado = false;

    listUsers()
      .then((res) => {
        if (cancelado) return;
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        const map = new Map(lista.map((u) => [u.id, u.nome]));
        setDocentesLookup(map);

        // Docentes ativos para seleção no formulário
        const ativos = lista.filter((u) => u.perfil === 'DOCENTE' && u.ativo);
        setDocentes(ativos);
        setDocentesErro(false);
      })
      .catch(() => {
        if (!cancelado) {
          setDocentesErro(true);
        }
      });

    return () => {
      cancelado = true;
    };
  }, []);

  // Foco inteligente após ação
  useEffect(() => {
    if (!focoAposAcao) return;

    const id = focoAposAcao;
    const timer = setTimeout(() => {
      setFocoAposAcao(null);
      const tableBtn = editButtonsTableRef.current[id];
      const cardBtn = editButtonsCardRef.current[id];

      const isMobile =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(max-width: 768px)').matches;

      let target = null;
      if (isMobile) {
        if (cardBtn && document.contains(cardBtn)) target = cardBtn;
      } else {
        if (tableBtn && document.contains(tableBtn)) target = tableBtn;
      }

      if (!target || !document.contains(target)) {
        if (listaContainerRef.current && document.contains(listaContainerRef.current)) {
          target = listaContainerRef.current;
        } else if (buscaInputRef.current && document.contains(buscaInputRef.current)) {
          target = buscaInputRef.current;
        }
      }

      target?.focus();
    }, 0);

    return () => clearTimeout(timer);
  }, [focoAposAcao]);

  // Carrega turmas
  useEffect(() => {
    let ativo = true;

    listTurmas()
      .then((res) => {
        if (!ativo) return;
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        setTurmas(lista);
        setErro(null);
      })
      .catch((error) => {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar a lista de turmas.');
      })
      .finally(() => {
        if (!ativo) return;
        setLoadingInicial(false);
        setAtualizando(false);
      });

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function recarregar({ inicial = false } = {}) {
    if (inicial || turmas === null) {
      setLoadingInicial(true);
    } else {
      setAtualizando(true);
    }
    setTentativa((prev) => prev + 1);
  }

  const turmasFiltradas = useMemo(() => {
    if (!turmas) return [];

    return turmas.filter((t) => {
      // Busca por curso, disciplina, código e líder
      if (busca.trim()) {
        const termo = busca.trim().toLowerCase();
        const cursoMatch = t.curso?.toLowerCase().includes(termo);
        const discMatch = t.disciplina?.toLowerCase().includes(termo);
        const codMatch = (t.codigo || t.turma)?.toLowerCase().includes(termo);
        const liderMatch = t.lider?.toLowerCase().includes(termo);
        if (!cursoMatch && !discMatch && !codMatch && !liderMatch) return false;
      }

      // Filtro de turno
      if (filtroTurno !== 'TODOS' && t.turno !== filtroTurno) {
        return false;
      }

      // Filtro de situação (Ativas por padrão, Inativas, Todas)
      if (filtroSituacao === 'ATIVAS' && !t.ativa) return false;
      if (filtroSituacao === 'INATIVAS' && t.ativa) return false;

      return true;
    });
  }, [turmas, busca, filtroTurno, filtroSituacao]);

  function handleNovaTurma() {
    setTurmaEmEdicao(null);
    setModalTurmaAberto(true);
  }

  function handleEditar(turma) {
    setTurmaEmEdicao(turma);
    setModalTurmaAberto(true);
  }

  function handleSucessoTurma() {
    recarregar();
  }

  async function handleConfirmarDesativacao() {
    if (!turmaParaDesativar) return;

    const idDesativado = turmaParaDesativar.id;
    setDesativando(true);

    try {
      await deactivateTurma(idDesativado);
      toast.success('Turma desativada com sucesso!');

      setTurmas((prev) =>
        prev ? prev.map((t) => (t.id === idDesativado ? { ...t, ativa: false } : t)) : prev,
      );

      setTurmaParaDesativar(null);
      setFocoAposAcao(idDesativado);
      recarregar();
    } catch (error) {
      if (error?.status === 404 || error?.message?.includes('não encontrada')) {
        toast.error('Turma não encontrada. A lista foi atualizada.');
        setTurmaParaDesativar(null);
        recarregar();
      } else {
        toast.error(error?.message || 'Não foi possível desativar a turma.');
      }
    } finally {
      setDesativando(false);
    }
  }

  async function handleReativar(turma) {
    const idReativado = turma.id;
    setReativandoId(idReativado);

    try {
      await reativarTurma(idReativado, turma);
      toast.success('Turma reativada com sucesso!');

      setTurmas((prev) =>
        prev ? prev.map((t) => (t.id === idReativado ? { ...t, ativa: true } : t)) : prev,
      );

      setFocoAposAcao(idReativado);
      recarregar();
    } catch (error) {
      if (error?.status === 404 || error?.message?.includes('não encontrada')) {
        toast.error('Turma não encontrada. A lista foi atualizada.');
        recarregar();
      } else {
        toast.error(error?.message || 'Não foi possível reativar a turma.');
      }
    } finally {
      setReativandoId(null);
    }
  }

  function formatarDocente(docenteId) {
    return docentesLookup.get(docenteId) ?? `Docente #${docenteId}`;
  }

  return (
    <section className="gestao-turmas" aria-labelledby="titulo-gestao-turmas">
      <SectionHeader
        id="titulo-gestao-turmas"
        title="Turmas"
        subtitle="Cadastre e acompanhe as turmas para agendamento dos laboratórios"
      >
        <Button variant="outline" onClick={() => setModalImportarAberto(true)}>
          Importar CSV
        </Button>
        <Button variant="primary" onClick={handleNovaTurma}>
          + Nova turma
        </Button>
      </SectionHeader>

      <div className="gestao-turmas__filtros">
        <div className="gestao-turmas__busca">
          <label htmlFor="busca-turma" className="sr-only">
            Buscar por curso, disciplina, código ou líder
          </label>
          <input
            id="busca-turma"
            ref={buscaInputRef}
            type="search"
            className="gestao-turmas__busca-input"
            placeholder="Buscar por curso, disciplina, código ou líder..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="gestao-turmas__segmentos">
          <div className="gestao-turmas__segmento-item">
            <SegmentedControl
              ariaLabel="Filtrar por turno"
              options={FILTROS_TURNO}
              value={filtroTurno}
              onChange={setFiltroTurno}
            />
          </div>
          <div className="gestao-turmas__segmento-item">
            <SegmentedControl
              ariaLabel="Filtrar por situação"
              options={FILTROS_SITUACAO}
              value={filtroSituacao}
              onChange={setFiltroSituacao}
            />
          </div>
        </div>
      </div>

      {turmas && (
        <div className="gestao-turmas__info-barra" aria-live="polite">
          <span className="gestao-turmas__contador">
            {turmasFiltradas.length}{' '}
            {turmasFiltradas.length === 1 ? 'turma encontrada' : 'turmas encontradas'}
          </span>
        </div>
      )}

      {loadingInicial && turmas === null && <LoadingState label="Carregando turmas..." count={4} />}

      {!loadingInicial && erro && turmas === null && (
        <ErrorState
          title="Erro ao carregar turmas"
          message={erro}
          onRetry={() => recarregar({ inicial: true })}
        />
      )}

      {!loadingInicial && !erro && turmas && turmas.length === 0 && (
        <EmptyState title="Nenhuma turma cadastrada">
          Clique no botão &quot;+ Nova turma&quot; acima para cadastrar a primeira turma.
        </EmptyState>
      )}

      {!loadingInicial && !erro && turmas && turmas.length > 0 && turmasFiltradas.length === 0 && (
        <EmptyState title="Nenhuma turma encontrada">
          Tente alterar os termos da busca ou os filtros de turno e situação.
        </EmptyState>
      )}

      {turmas && turmasFiltradas.length > 0 && (
        <div
          ref={listaContainerRef}
          tabIndex={-1}
          role="region"
          aria-label="Lista de turmas"
          className="gestao-turmas__conteudo"
          aria-busy={atualizando}
        >
          {/* Tabela Semântica para Desktop */}
          <div
            className="gestao-turmas__table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Tabela de turmas"
          >
            <table className="gestao-turmas__table">
              <thead>
                <tr>
                  <th scope="col">Turma</th>
                  <th scope="col">Curso</th>
                  <th scope="col">Disciplina</th>
                  <th scope="col">Período</th>
                  <th scope="col">Turno</th>
                  <th scope="col">Alunos</th>
                  <th scope="col">Docente</th>
                  <th scope="col">Situação</th>
                  <th scope="col" className="gestao-turmas__col-acoes">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {turmasFiltradas.map((t) => {
                  const isInactive = !t.ativa;

                  return (
                    <tr
                      key={t.id}
                      className={isInactive ? 'gestao-turmas__tr--inativo' : undefined}
                    >
                      <td className="gestao-turmas__td-codigo">
                        <strong>{t.codigo || t.turma}</strong>
                        {t.horario_inicio && t.horario_fim && (
                          <span className="gestao-turmas__subinfo">
                            {t.horario_inicio} - {t.horario_fim}
                          </span>
                        )}
                      </td>
                      <td>{t.curso}</td>
                      <td>{t.disciplina || '—'}</td>
                      <td>{t.periodo || '—'}</td>
                      <td>
                        <span className="gestao-turmas__chip gestao-turmas__chip--turno">
                          {TURNOS[t.turno] ?? t.turno ?? '—'}
                        </span>
                      </td>
                      <td>{t.qtd_alunos} alunos</td>
                      <td>{formatarDocente(t.docente_id)}</td>
                      <td>
                        <span
                          className={`gestao-turmas__chip ${
                            t.ativa ? 'gestao-turmas__chip--ativa' : 'gestao-turmas__chip--inativa'
                          }`}
                        >
                          {t.ativa ? 'Ativa' : 'Inativa'}
                        </span>
                      </td>
                      <td className="gestao-turmas__col-acoes">
                        <div className="gestao-turmas__acoes-linha">
                          <Button
                            ref={(el) => {
                              if (el) editButtonsTableRef.current[t.id] = el;
                              else delete editButtonsTableRef.current[t.id];
                            }}
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditar(t)}
                            aria-label={`Editar turma ${t.codigo || t.turma}`}
                          >
                            Editar
                          </Button>
                          {t.ativa ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setTurmaParaDesativar(t)}
                              aria-label={`Desativar turma ${t.codigo || t.turma}`}
                            >
                              Desativar
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={reativandoId === t.id}
                              onClick={() => handleReativar(t)}
                              aria-label={`Reativar turma ${t.codigo || t.turma}`}
                            >
                              Reativar
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards para Mobile */}
          <div className="gestao-turmas__cards-mobile">
            {turmasFiltradas.map((t) => {
              const isInactive = !t.ativa;

              return (
                <article
                  key={`card-${t.id}`}
                  className={`gestao-turmas__card ${
                    isInactive ? 'gestao-turmas__card--inativo' : ''
                  }`}
                >
                  <div className="gestao-turmas__card-header">
                    <div>
                      <h3 className="gestao-turmas__card-title">{t.codigo || t.turma}</h3>
                      <p className="gestao-turmas__card-subtitle">{t.curso}</p>
                    </div>
                    <span
                      className={`gestao-turmas__chip ${
                        t.ativa ? 'gestao-turmas__chip--ativa' : 'gestao-turmas__chip--inativa'
                      }`}
                    >
                      {t.ativa ? 'Ativa' : 'Inativa'}
                    </span>
                  </div>

                  <div className="gestao-turmas__card-details">
                    <div>
                      <span className="gestao-turmas__card-label">Disciplina:</span>{' '}
                      <span>{t.disciplina || '—'}</span>
                    </div>
                    <div>
                      <span className="gestao-turmas__card-label">Período:</span>{' '}
                      <span>{t.periodo || '—'}</span>
                    </div>
                    <div>
                      <span className="gestao-turmas__card-label">Turno:</span>{' '}
                      <span className="gestao-turmas__chip gestao-turmas__chip--turno">
                        {TURNOS[t.turno] ?? t.turno ?? '—'}
                      </span>
                    </div>
                    <div>
                      <span className="gestao-turmas__card-label">Alunos:</span>{' '}
                      <span>{t.qtd_alunos} alunos</span>
                    </div>
                    <div>
                      <span className="gestao-turmas__card-label">Docente:</span>{' '}
                      <span>{formatarDocente(t.docente_id)}</span>
                    </div>
                    {t.horario_inicio && t.horario_fim && (
                      <div>
                        <span className="gestao-turmas__card-label">Horário:</span>{' '}
                        <span>
                          {t.horario_inicio} - {t.horario_fim}
                        </span>
                      </div>
                    )}
                    {Array.isArray(t.dias_semana) && t.dias_semana.length > 0 && (
                      <div>
                        <span className="gestao-turmas__card-label">Dias:</span>{' '}
                        <span>{t.dias_semana.join(', ')}</span>
                      </div>
                    )}
                    {t.lider && (
                      <div>
                        <span className="gestao-turmas__card-label">Líder:</span>{' '}
                        <span>{t.lider}</span>
                      </div>
                    )}
                  </div>

                  <div className="gestao-turmas__card-actions">
                    <Button
                      ref={(el) => {
                        if (el) editButtonsCardRef.current[t.id] = el;
                        else delete editButtonsCardRef.current[t.id];
                      }}
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditar(t)}
                      aria-label={`Editar turma ${t.codigo || t.turma}`}
                    >
                      Editar
                    </Button>
                    {t.ativa ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setTurmaParaDesativar(t)}
                        aria-label={`Desativar turma ${t.codigo || t.turma}`}
                      >
                        Desativar
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={reativandoId === t.id}
                        onClick={() => handleReativar(t)}
                        aria-label={`Reativar turma ${t.codigo || t.turma}`}
                      >
                        Reativar
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Turma */}
      <TurmaModal
        open={modalTurmaAberto}
        onClose={() => setModalTurmaAberto(false)}
        turma={turmaEmEdicao}
        docentes={docentes}
        docentesErro={docentesErro}
        todasTurmas={turmas || []}
        onSuccess={handleSucessoTurma}
      />

      {/* Modal Importar Turmas via CSV */}
      <ImportarTurmasModal
        open={modalImportarAberto}
        onClose={() => setModalImportarAberto(false)}
        onSuccess={() => {
          toast.success('Turmas importadas com sucesso!');
          setTentativa((prev) => prev + 1);
        }}
      />

      {/* Diálogo de confirmação para desativar */}
      <ConfirmDialog
        open={Boolean(turmaParaDesativar)}
        title="Desativar turma"
        message={
          turmaParaDesativar
            ? `Tem certeza que deseja desativar a turma "${turmaParaDesativar.codigo || turmaParaDesativar.turma}" (${turmaParaDesativar.disciplina})? Ela não estará mais disponível para agendamento no Wizard.`
            : ''
        }
        confirmLabel="Desativar"
        cancelLabel="Cancelar"
        variant="danger"
        loading={desativando}
        onConfirm={handleConfirmarDesativacao}
        onCancel={() => setTurmaParaDesativar(null)}
      />
    </section>
  );
}
