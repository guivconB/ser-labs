import { useEffect, useMemo, useState } from 'react';
import {
  aprovarReserva,
  downloadPap,
  getReservasPendentes,
  rejeitarReserva,
} from '@/entities/reserva';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import { ModalDecisao } from './ModalDecisao.jsx';
import './FilaAprovacoes.css';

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

  const [reservas, setReservas] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  // Filtros
  const [areaFiltro, setAreaFiltro] = useState('TODAS');
  const [busca, setBusca] = useState('');

  // Modais de ação
  const [modalDecisao, setModalDecisao] = useState({
    open: false,
    tipo: 'APROVAR',
    reserva: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPapId, setDownloadingPapId] = useState(null);

  useEffect(() => {
    let ativo = true;

    async function buscar() {
      try {
        const filtros = {};
        if (areaFiltro !== 'TODAS') {
          filtros.area = areaFiltro;
        }
        const lista = await getReservasPendentes(filtros);
        if (!ativo) return;
        setReservas(lista);
        setErro(null);
      } catch (error) {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar as reservas pendentes.');
      }
    }

    buscar();

    return () => {
      ativo = false;
    };
  }, [areaFiltro, tentativa]);

  const handleTentarDeNovo = () => {
    setReservas(null);
    setErro(null);
    setTentativa((t) => t + 1);
  };

  const handleAreaChange = (novaArea) => {
    setReservas(null);
    setAreaFiltro(novaArea);
  };

  const handleAbrirDecisao = (tipo, reserva) => {
    setModalDecisao({
      open: true,
      tipo,
      reserva,
    });
  };

  const handleFecharDecisao = () => {
    if (!submitting) {
      setModalDecisao((prev) => ({ ...prev, open: false, reserva: null }));
    }
  };

  const handleConfirmarDecisao = async (justificativa) => {
    const { tipo, reserva } = modalDecisao;
    if (!reserva) return;

    setSubmitting(true);
    try {
      if (tipo === 'APROVAR') {
        await aprovarReserva(reserva.id, justificativa);
        toast.success('Reserva aprovada com sucesso!');
      } else {
        await rejeitarReserva(reserva.id, justificativa);
        toast.success('Reserva rejeitada com sucesso.');
      }

      setReservas((atuais) => (atuais ? atuais.filter((r) => r.id !== reserva.id) : []));
      setModalDecisao({ open: false, tipo: 'APROVAR', reserva: null });
    } catch (error) {
      toast.error(error?.message || 'Falha ao registrar a decisão da reserva.');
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

  // Filtragem da busca textual local
  const reservasFiltradas = useMemo(() => {
    if (!reservas) return [];
    const query = busca.trim().toLowerCase();
    if (!query) return reservas;

    return reservas.filter((r) => {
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
  }, [reservas, busca]);

  const totalPendentes = reservas ? reservas.length : 0;
  const loading = reservas === null && !erro;

  return (
    <section className="fila-aprovacoes" aria-labelledby="titulo-aprovacoes">
      <SectionHeader
        id="titulo-aprovacoes"
        title="Fila de aprovação"
        subtitle="Analise e delibere sobre os pedidos de reserva pendentes"
      >
        <SegmentedControl
          ariaLabel="Filtrar pedidos por área"
          options={OPCOES_FILTRO_AREA}
          value={areaFiltro}
          onChange={handleAreaChange}
        />
      </SectionHeader>

      <div className="fila-aprovacoes__toolbar">
        <div className="fila-aprovacoes__busca">
          <input
            type="search"
            className="fila-aprovacoes__busca-input"
            placeholder="Buscar por laboratório, docente, disciplina ou código..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar agendamentos pendentes"
          />
        </div>

        <div className="fila-aprovacoes__contador" aria-live="polite">
          <span className="fila-aprovacoes__badge-contador">
            {totalPendentes} {totalPendentes === 1 ? 'pedido pendente' : 'pedidos pendentes'}
          </span>
        </div>
      </div>

      {loading && <LoadingState label="Carregando pedidos de reserva pendentes..." />}

      {!loading && erro && <ErrorState message={erro} onRetry={handleTentarDeNovo} />}

      {!loading && !erro && reservasFiltradas.length === 0 && (
        <EmptyState
          title={busca.trim() ? 'Nenhum agendamento encontrado' : 'Nenhum pedido pendente'}
        >
          {busca.trim()
            ? 'Não encontramos nenhum agendamento pendente que corresponda aos filtros de busca.'
            : 'Todos os pedidos foram analisados. Novos agendamentos aparecerão aqui assim que submetidos pelos docentes.'}
        </EmptyState>
      )}

      {!loading && !erro && reservasFiltradas.length > 0 && (
        <div
          className="fila-aprovacoes__grid"
          role="feed"
          aria-label="Lista de agendamentos pendentes"
        >
          {reservasFiltradas.map((reserva) => {
            const areaCodigo =
              reserva.area_codigo || reserva.area || reserva.laboratorio?.area_codigo || 'SAUDE';
            const ehSaude = areaCodigo === 'SAUDE';
            const temPap = ehSaude && (reserva.pap_codigo || reserva.pap);
            const horarios = Array.isArray(reserva.horarios) ? reserva.horarios : [];
            const dataRelativa = reserva.data
              ? formatRelativeDate(reserva.data)
              : 'Data indefinida';

            return (
              <Card key={reserva.id} className={`fila-card fila-card--${areaCodigo.toLowerCase()}`}>
                <header className="fila-card__header">
                  <div className="fila-card__badges">
                    <span
                      className={`fila-card__area-chip fila-card__area-chip--${areaCodigo.toLowerCase()}`}
                    >
                      {ehSaude ? 'Saúde' : 'Tecnologia'}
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

                    {temPap && (
                      <div className="fila-card__detalhe-item fila-card__detalhe-item--pap">
                        <dt>PAP</dt>
                        <dd className="fila-card__pap-info">
                          <span>{reserva.pap_codigo || reserva.pap?.codigo || 'Anexada'}</span>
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
                        </dd>
                      </div>
                    )}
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
                </div>

                <footer className="fila-card__acoes">
                  <Button
                    variant="outline"
                    className="fila-card__btn-rejeitar"
                    onClick={() => handleAbrirDecisao('REJEITAR', reserva)}
                  >
                    Rejeitar
                  </Button>
                  <Button
                    variant="primary"
                    className="fila-card__btn-aprovar"
                    onClick={() => handleAbrirDecisao('APROVAR', reserva)}
                  >
                    Aprovar
                  </Button>
                </footer>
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
        onConfirm={handleConfirmarDecisao}
        onClose={handleFecharDecisao}
      />
    </section>
  );
}
