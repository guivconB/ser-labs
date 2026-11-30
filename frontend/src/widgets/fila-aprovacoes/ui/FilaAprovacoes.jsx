import { useEffect, useMemo, useRef, useState } from 'react';
import {
  aprovarReserva,
  cancelarReserva,
  downloadPap,
  getReservaPorCodigo,
  getReservas,
  rejeitarReserva,
} from '@/entities/reserva';
import { useSession } from '@/entities/user';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { SelectField } from '@/shared/ui/Field';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import { ModalDecisao } from './ModalDecisao.jsx';
import './FilaAprovacoes.css';

const OPCOES_FILTRO_STATUS = [
  { value: 'PENDENTE', label: 'Pendentes' },
  { value: 'APROVADA', label: 'Aprovadas' },
  { value: 'REJEITADA', label: 'Rejeitadas' },
  { value: 'CANCELADA', label: 'Canceladas' },
  { value: 'TODAS', label: 'Todas' },
];

const FILTRO_TODOS_LABS = 'TODOS';
const PADRAO_CODIGO_RESERVA = /^(SAU|TI)-\d{4}-\d+$/i;

const OPCOES_FILTRO_AREA = [
  { value: 'TODAS', label: 'Todas as áreas' },
  { value: 'SAUDE', label: 'Saúde' },
  { value: 'TI', label: 'Tecnologia' },
];

function DownloadIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function FilaAprovacoes() {
  const toast = useToast();
  const { user } = useSession();
  const isCoordenacao = user?.perfil === 'COORDENACAO';

  const [reservas, setReservas] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  // Filtros
  const [statusFiltro, setStatusFiltro] = useState('PENDENTE');
  const [areaFiltro, setAreaFiltro] = useState('TODAS');
  const [busca, setBusca] = useState('');
  const [labFiltro, setLabFiltro] = useState(FILTRO_TODOS_LABS);
  const [reservaPorCodigo, setReservaPorCodigo] = useState(null);
  const [buscandoCodigo, setBuscandoCodigo] = useState(false);

  // Cancelamento de reserva já aprovada
  const [reservaParaCancelar, setReservaParaCancelar] = useState(null);
  const [cancelando, setCancelando] = useState(false);

  // Modais de ação
  const [modalDecisao, setModalDecisao] = useState({
    open: false,
    tipo: 'APROVAR',
    reserva: null,
  });
  const [erroConflito, setErroConflito] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPapId, setDownloadingPapId] = useState(null);

  // Ref para devolver o foco após fechamento do modal
  const ultimoFocoRef = useRef(null);

  useEffect(() => {
    let ativo = true;

    async function buscar() {
      try {
        const filtros = {};
        if (statusFiltro !== 'TODAS') {
          filtros.status = statusFiltro;
        }
        if (isCoordenacao && areaFiltro !== 'TODAS') {
          filtros.area = areaFiltro;
        }

        const lista = await getReservas(filtros);
        if (!ativo) return;
        setReservas(lista);
        setErro(null);
      } catch (error) {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar os pedidos de reserva.');
      }
    }

    buscar();

    return () => {
      ativo = false;
    };
  }, [statusFiltro, areaFiltro, tentativa, isCoordenacao]);

  const handleTentarDeNovo = () => {
    setReservas(null);
    setReservaPorCodigo(null);
    setErro(null);
    setTentativa((t) => t + 1);
  };

  const handleStatusChange = (novoStatus) => {
    setReservas(null);
    setReservaPorCodigo(null);
    setLabFiltro(FILTRO_TODOS_LABS);
    setStatusFiltro(novoStatus);
  };

  const handleAreaChange = (novaArea) => {
    setReservas(null);
    setReservaPorCodigo(null);
    setLabFiltro(FILTRO_TODOS_LABS);
    setAreaFiltro(novaArea);
  };

  const buscaEhCodigo = PADRAO_CODIGO_RESERVA.test(busca.trim());

  const handleBuscarPorCodigo = async () => {
    const codigo = busca.trim();
    if (!codigo) return;
    setBuscandoCodigo(true);
    try {
      const encontrada = await getReservaPorCodigo(codigo);
      setReservaPorCodigo(encontrada);
    } catch (error) {
      setReservaPorCodigo(null);
      toast.error(error?.message || `Nenhuma reserva encontrada com o código "${codigo}".`);
    } finally {
      setBuscandoCodigo(false);
    }
  };

  const handleAbrirCancelamento = (reserva, event) => {
    ultimoFocoRef.current = event?.currentTarget || null;
    setReservaParaCancelar(reserva);
  };

  const handleFecharCancelamento = () => {
    if (cancelando) return;
    setReservaParaCancelar(null);
    ultimoFocoRef.current?.focus();
  };

  const handleConfirmarCancelamento = async () => {
    if (!reservaParaCancelar) return;
    setCancelando(true);
    try {
      await cancelarReserva(reservaParaCancelar.id);
      toast.success('Reserva cancelada com sucesso.');
      setReservaParaCancelar(null);
      setReservaPorCodigo(null);
      setTentativa((t) => t + 1);
    } catch (error) {
      // 404 (não existe mais) e 409 (já mudou de status) chegam com a mensagem do backend
      toast.error(error?.message || 'Não foi possível cancelar a reserva.');
      setReservaParaCancelar(null);
      setReservaPorCodigo(null);
      setTentativa((t) => t + 1);
    } finally {
      setCancelando(false);
    }
  };

  const handleAbrirDecisao = (tipo, reserva, event) => {
    ultimoFocoRef.current = event?.currentTarget || null;
    setErroConflito(null);
    setModalDecisao({
      open: true,
      tipo,
      reserva,
    });
  };

  const handleFecharDecisao = () => {
    if (!submitting) {
      setModalDecisao((prev) => ({ ...prev, open: false, reserva: null }));
      setErroConflito(null);
      if (ultimoFocoRef.current) {
        ultimoFocoRef.current.focus();
      }
    }
  };

  const handleConfirmarDecisao = async (justificativa) => {
    const { tipo, reserva } = modalDecisao;
    if (!reserva) return;

    setSubmitting(true);
    setErroConflito(null);
    try {
      if (tipo === 'APROVAR') {
        await aprovarReserva(reserva.id, justificativa);
        toast.success('Reserva aprovada com sucesso!');
      } else {
        await rejeitarReserva(reserva.id, justificativa);
        toast.success('Reserva rejeitada com sucesso.');
      }

      setModalDecisao({ open: false, tipo: 'APROVAR', reserva: null });
      setReservaPorCodigo(null);
      setTentativa((t) => t + 1);
      if (ultimoFocoRef.current) {
        ultimoFocoRef.current.focus();
      }
    } catch (error) {
      if (error?.status === 409 || /conflit/i.test(error?.message || '')) {
        setErroConflito(error?.message || 'Conflito de horário com outra reserva já aprovada.');
      } else {
        toast.error(error?.message || 'Falha ao registrar a decisão da reserva.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBaixarPap = async (reserva) => {
    setDownloadingPapId(reserva.id);
    try {
      const nomeArquivo = reserva.pap?.nome_arquivo || `pap-${reserva.codigo || reserva.id}.pdf`;
      await downloadPap(reserva.id, nomeArquivo);
      toast.success('Download da PAP iniciado!');
    } catch (error) {
      toast.error(error?.message || 'Não foi possível baixar o arquivo da PAP.');
    } finally {
      setDownloadingPapId(null);
    }
  };

  // Laboratórios que aparecem nas reservas carregadas (sem chamada extra ao backend)
  const opcoesLaboratorio = useMemo(() => {
    if (!reservas) return [];
    const porId = new Map();
    reservas.forEach((r) => {
      const id = r.laboratorio?.id ?? r.laboratorio_id;
      const nome = r.laboratorio?.nome ?? r.laboratorio_nome;
      if (id != null && nome) porId.set(String(id), nome);
    });
    return [...porId.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [reservas]);

  // Filtragem local: laboratório e busca textual
  const reservasFiltradas = useMemo(() => {
    if (!reservas) return [];
    const query = busca.trim().toLowerCase();
    const doLaboratorio =
      labFiltro === FILTRO_TODOS_LABS
        ? reservas
        : reservas.filter((r) => String(r.laboratorio?.id ?? r.laboratorio_id) === labFiltro);
    if (!query) return doLaboratorio;

    return doLaboratorio.filter((r) => {
      const labNome = r.laboratorio?.nome?.toLowerCase() || '';
      const docente = r.docente_nome?.toLowerCase() || '';
      const disciplina = r.disciplina?.toLowerCase() || '';
      const curso = r.curso?.toLowerCase() || '';
      const codigo = r.codigo?.toLowerCase() || '';
      const pap = (r.pap_codigo || r.pap?.codigo || '').toLowerCase();

      return (
        labNome.includes(query) ||
        docente.includes(query) ||
        disciplina.includes(query) ||
        curso.includes(query) ||
        codigo.includes(query) ||
        pap.includes(query)
      );
    });
  }, [reservas, busca, labFiltro]);

  const reservasExibidas = reservaPorCodigo ? [reservaPorCodigo] : reservasFiltradas;

  const pendentesCount = useMemo(() => {
    if (!reservas) return null;
    return reservas.filter((r) => r.status === 'PENDENTE').length;
  }, [reservas]);

  const tituloComContador =
    statusFiltro === 'PENDENTE' && pendentesCount !== null
      ? `Fila de Aprovação (${pendentesCount})`
      : 'Fila de Aprovação';

  return (
    <section className="fila-aprovacoes" aria-labelledby="titulo-fila">
      <SectionHeader
        id="titulo-fila"
        title={tituloComContador}
        subtitle="Analise e delibere sobre as solicitações de uso dos laboratórios"
      >
        <div className="fila-aprovacoes__filtros">
          <SegmentedControl
            ariaLabel="Filtrar por status"
            options={OPCOES_FILTRO_STATUS}
            value={statusFiltro}
            onChange={handleStatusChange}
          />

          {isCoordenacao && (
            <SegmentedControl
              ariaLabel="Filtrar por área"
              options={OPCOES_FILTRO_AREA}
              value={areaFiltro}
              onChange={handleAreaChange}
            />
          )}
        </div>
      </SectionHeader>

      <div className="fila-aprovacoes__toolbar">
        <div className="fila-aprovacoes__busca">
          <input
            type="search"
            className="fila-aprovacoes__busca-input"
            placeholder="Buscar por código, laboratório, professor ou disciplina..."
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              if (reservaPorCodigo) setReservaPorCodigo(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && buscaEhCodigo && reservasFiltradas.length === 0) {
                e.preventDefault();
                handleBuscarPorCodigo();
              }
            }}
            aria-label="Buscar agendamentos na fila"
          />
        </div>

        {opcoesLaboratorio.length > 1 && (
          <div className="fila-aprovacoes__lab">
            <SelectField
              label="Filtrar por laboratório"
              value={labFiltro}
              onChange={(e) => setLabFiltro(e.target.value)}
              options={[
                { value: FILTRO_TODOS_LABS, label: 'Todos os laboratórios' },
                ...opcoesLaboratorio,
              ]}
            />
          </div>
        )}

        {reservas && (
          <div className="fila-aprovacoes__contador" aria-live="polite">
            <span className="fila-aprovacoes__badge-contador">
              {reservasExibidas.length}{' '}
              {reservasExibidas.length === 1 ? 'solicitação' : 'solicitações'}
            </span>
          </div>
        )}
      </div>

      {/* Estados de Carga / Erro / Vazio */}
      {erro && <ErrorState message={erro} onRetry={handleTentarDeNovo} />}

      {!erro && !reservas && <LoadingState label="Carregando pedidos de reserva..." count={4} />}

      {!erro && reservas && reservasExibidas.length === 0 && (
        <EmptyState
          title="Nenhum pedido encontrado"
          action={
            buscaEhCodigo ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleBuscarPorCodigo}
                disabled={buscandoCodigo}
              >
                {buscandoCodigo ? 'Buscando...' : 'Buscar código em todos os status'}
              </Button>
            ) : null
          }
        >
          {busca
            ? `Nenhum agendamento corresponde ao termo "${busca}".`
            : statusFiltro === 'PENDENTE'
              ? 'Não há solicitações de agendamento pendentes no momento.'
              : 'Nenhum agendamento encontrado para o filtro selecionado.'}
        </EmptyState>
      )}

      {/* Lista de Cards */}
      {!erro && reservas && reservasExibidas.length > 0 && (
        <div className="fila-aprovacoes__grid">
          {reservasExibidas.map((reserva) => {
            const areaCodigo =
              reserva.laboratorio?.area_codigo || reserva.area_codigo || reserva.area || 'SAUDE';
            const ehSaude = areaCodigo === 'SAUDE';
            const temArquivoPap = Boolean(reserva.pap?.nome_arquivo || reserva.pap?.tamanho_bytes);
            const temPap = Boolean(reserva.pap_codigo || reserva.pap);
            const dataRelativa = reserva.data
              ? formatRelativeDate(reserva.data)
              : 'Data não informada';
            const horarios = Array.isArray(reserva.horarios) ? reserva.horarios : [];
            const ehPendente = reserva.status === 'PENDENTE';

            return (
              <Card key={reserva.id} className="fila-card">
                <header className="fila-card__header">
                  <div className="fila-card__badges">
                    <span
                      className={`fila-card__area-chip fila-card__area-chip--${areaCodigo.toLowerCase()}`}
                    >
                      {ehSaude ? 'Saúde' : 'Tecnologia'}
                    </span>
                    <span
                      className={`fila-card__status-chip fila-card__status-chip--${reserva.status.toLowerCase()}`}
                    >
                      {reserva.status}
                    </span>
                    <span className="fila-card__codigo">{reserva.codigo || `#${reserva.id}`}</span>
                  </div>

                  <div className="fila-card__datetime">
                    <span className="fila-card__data-badge">{dataRelativa}</span>
                    <span className="fila-card__horario">
                      {reserva.hora_inicio} – {reserva.hora_fim}
                    </span>
                  </div>
                </header>

                <div className="fila-card__corpo">
                  <h3 className="fila-card__lab-nome">{reserva.laboratorio?.nome}</h3>

                  <div className="fila-card__docente">
                    <span className="fila-card__rotulo">Solicitante:</span>{' '}
                    <span className="fila-card__docente-nome">
                      {reserva.docente_nome || 'Docente'}
                    </span>
                  </div>

                  <dl className="fila-card__detalhes">
                    <div className="fila-card__detalhe-item">
                      <dt>Disciplina</dt>
                      <dd>{reserva.disciplina || '—'}</dd>
                    </div>

                    <div className="fila-card__detalhe-item">
                      <dt>Curso / Turma</dt>
                      <dd>
                        {reserva.curso || '—'}
                        {reserva.periodo_turma ? ` (${reserva.periodo_turma})` : ''}
                      </dd>
                    </div>

                    <div className="fila-card__detalhe-item">
                      <dt>Lotação</dt>
                      <dd>{reserva.qtd_alunos} alunos</dd>
                    </div>

                    <div className="fila-card__detalhe-item fila-card__detalhe-item--pap">
                      <dt>PAP</dt>
                      <dd className="fila-card__pap-info">
                        <span>
                          {temPap
                            ? reserva.pap_codigo || reserva.pap?.codigo || 'Anexada'
                            : 'Sem PAP'}
                        </span>
                        {temArquivoPap && (
                          <button
                            type="button"
                            className="fila-card__btn-pap"
                            onClick={() => handleBaixarPap(reserva)}
                            disabled={downloadingPapId === reserva.id}
                            title="Baixar arquivo da PAP"
                            aria-label={`Baixar PAP da reserva ${reserva.codigo || reserva.id}`}
                          >
                            <DownloadIcon />
                            <span>
                              {downloadingPapId === reserva.id ? 'Baixando...' : 'Baixar PAP'}
                            </span>
                          </button>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {horarios.length > 1 && (
                    <div className="fila-card__grupos">
                      <h4 className="fila-card__grupos-titulo">
                        Divisão de Grupos ({horarios.length} grupos):
                      </h4>
                      <ul className="fila-card__grupos-lista">
                        {horarios.map((bloco, idx) => (
                          <li key={idx} className="fila-card__grupo-item">
                            <span className="fila-card__grupo-num">
                              Grupo {bloco.grupo ?? idx + 1}:
                            </span>
                            <span className="fila-card__grupo-hora">
                              {bloco.hora_inicio} – {bloco.hora_fim}
                            </span>
                            {bloco.qtd_alunos && (
                              <span className="fila-card__grupo-qtd">
                                ({bloco.qtd_alunos} alunos)
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reserva.observacao && (
                    <div className="fila-card__observacao">
                      <span className="fila-card__rotulo">Observações do Docente:</span>
                      <p className="fila-card__observacao-texto">
                        &ldquo;{reserva.observacao}&rdquo;
                      </p>
                    </div>
                  )}

                  {!ehPendente && reserva.justificativa && (
                    <div className="fila-card__observacao">
                      <span className="fila-card__rotulo">Justificativa da Decisão:</span>
                      <p className="fila-card__observacao-texto">{reserva.justificativa}</p>
                    </div>
                  )}
                </div>

                {ehPendente && (
                  <footer className="fila-card__acoes">
                    <Button
                      variant="outline"
                      className="fila-card__btn-rejeitar"
                      onClick={(e) => handleAbrirDecisao('REJEITAR', reserva, e)}
                    >
                      Rejeitar
                    </Button>
                    <Button
                      variant="primary"
                      className="fila-card__btn-aprovar"
                      onClick={(e) => handleAbrirDecisao('APROVAR', reserva, e)}
                    >
                      Aprovar
                    </Button>
                  </footer>
                )}

                {reserva.status === 'APROVADA' && (
                  <footer className="fila-card__acoes">
                    <Button
                      variant="outline"
                      className="fila-card__btn-rejeitar"
                      onClick={(e) => handleAbrirCancelamento(reserva, e)}
                    >
                      Cancelar reserva
                    </Button>
                  </footer>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ModalDecisao
        key={modalDecisao.open ? `${modalDecisao.tipo}-${modalDecisao.reserva?.id}` : 'fechado'}
        open={modalDecisao.open}
        tipo={modalDecisao.tipo}
        reserva={modalDecisao.reserva}
        loading={submitting}
        erroConflito={erroConflito}
        onConfirm={handleConfirmarDecisao}
        onClose={handleFecharDecisao}
      />

      <ConfirmDialog
        open={reservaParaCancelar !== null}
        title="Cancelar reserva aprovada?"
        message={`A reserva de ${reservaParaCancelar?.laboratorio?.nome ?? 'laboratório'} (${reservaParaCancelar?.docente_nome ?? 'docente'}) será cancelada e o horário volta a ficar livre.`}
        confirmLabel="Cancelar reserva"
        cancelLabel="Manter reserva"
        loading={cancelando}
        onConfirm={handleConfirmarCancelamento}
        onCancel={handleFecharCancelamento}
      />
    </section>
  );
}
