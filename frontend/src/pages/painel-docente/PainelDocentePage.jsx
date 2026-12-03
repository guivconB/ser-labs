import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ReservaCard,
  ReservaDetalhesModal,
  finalizarAula,
  getHistorico,
  getMinhasReservas,
  getStatusLabel,
  iniciarAula,
} from '@/entities/reserva';
import { useSession } from '@/entities/user';
import { AgendarLabModal } from '@/features/agendar-lab';
import { ModalFeedbackLab } from '@/features/feedback-aula';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { Carousel } from '@/shared/ui/Carousel';
import { DataTable } from '@/shared/ui/DataTable';
import { Modal } from '@/shared/ui/Modal';
import { SearchField } from '@/shared/ui/SearchField';
import { useToast } from '@/shared/ui/Toast';
import { AppShell, getTabsForPerfil } from '@/widgets/app-shell';
import { CalendarioReservas } from '@/widgets/calendario-reservas';
import './PainelDocentePage.css';

export function PainelDocentePage() {
  const { user } = useSession();
  const userId = user?.id;
  const unidadeId = user?.unidade_id ?? user?.unidade?.id;
  const toast = useToast();
  // Quem vem da página "Minha conta" chega com a aba pedida em location.state
  const { state } = useLocation();
  const abaPedida = state?.tab;
  const abaPermitida = getTabsForPerfil(user?.perfil).some((tab) => tab.id === abaPedida);
  const [aba, setAba] = useState(abaPermitida ? abaPedida : undefined);
  const [proximas, setProximas] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [buscaHistorico, setBuscaHistorico] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [historicoListaAberto, setHistoricoListaAberto] = useState(false);
  const [reservaSelecionada, setReservaSelecionada] = useState(null);
  const [feedbackModalReserva, setFeedbackModalReserva] = useState(null);

  const handleComecarAula = async (reserva) => {
    const blocoId = reserva.bloco_id ?? reserva.id;
    try {
      await iniciarAula(blocoId);
      setProximas((prev) =>
        prev.map((item) =>
          (item.bloco_id ?? item.id) === blocoId
            ? { ...item, situacao_aula: 'EM_ANDAMENTO' }
            : item,
        ),
      );
      toast.success(`Aula iniciada em ${reserva.laboratorio?.nome || 'laboratório'}!`);
    } catch (err) {
      toast.error(err?.message || 'Erro ao iniciar aula.');
      setReloadTick((prev) => prev + 1);
    }
  };

  const handleFinalizarAula = async (reserva) => {
    const blocoId = reserva.bloco_id ?? reserva.id;
    try {
      await finalizarAula(blocoId);
      setProximas((prev) =>
        prev.map((item) =>
          (item.bloco_id ?? item.id) === blocoId ? { ...item, situacao_aula: 'FINALIZADA' } : item,
        ),
      );
      toast.success('Aula finalizada com sucesso!');
      setFeedbackModalReserva(reserva);
    } catch (err) {
      toast.error(err?.message || 'Erro ao finalizar aula.');
      setReloadTick((prev) => prev + 1);
    }
  };

  const handleReservaCancelada = (id) => {
    setProximas((prev) => prev.filter((item) => item.id !== id));
    setReloadTick((prev) => prev + 1);
  };

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    Promise.all([getMinhasReservas(userId), getHistorico(userId)])
      .then(([proximasData, historicoData]) => {
        if (!active) return;
        setProximas(Array.isArray(proximasData) ? proximasData : []);
        setHistorico(Array.isArray(historicoData) ? historicoData : []);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Não foi possível carregar seus agendamentos.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, unidadeId, reloadTick]);

  useEffect(() => {
    const handleTrocaAceita = () => setReloadTick((prev) => prev + 1);
    window.addEventListener('serlabs:troca-aceita', handleTrocaAceita);
    return () => window.removeEventListener('serlabs:troca-aceita', handleTrocaAceita);
  }, []);

  const handleTentarDeNovo = () => {
    setLoading(true);
    setError(null);
    setReloadTick((prev) => prev + 1);
  };

  const termoBusca = buscaHistorico.trim().toLowerCase();
  const historicoFiltrado = termoBusca
    ? historico.filter((item) => {
        const campos = [
          item.disciplina,
          item.curso,
          item.periodo_turma,
          item.codigo,
          item.laboratorio?.nome,
          item.status,
        ];
        return campos.some((valor) =>
          String(valor ?? '')
            .toLowerCase()
            .includes(termoBusca),
        );
      })
    : historico;

  return (
    <AppShell titulo="Painel do Docente" activeTab={aba} onTabChange={setAba}>
      {({ activeTab }) => (
        <div className="painel-docente">
          {/* Estado de Erro (C5) */}
          {activeTab !== 'calendario' && error && (
            <section
              className="painel-docente__state-card painel-docente__state-card--error"
              role="alert"
            >
              <div className="painel-docente__state-content">
                <h2 className="painel-docente__state-title">Ops! Algo deu errado</h2>
                <p className="painel-docente__state-text">{error}</p>
              </div>
              <Button onClick={handleTentarDeNovo}>Tentar de novo</Button>
            </section>
          )}

          {/* Estado Carregando / Skeleton (C5) */}
          {activeTab !== 'calendario' && loading && !error && (
            <div
              className="painel-docente__skeleton-wrapper"
              role="status"
              aria-live="polite"
              aria-label="Carregando agendamentos"
            >
              <span className="sr-only">Carregando seus laboratórios...</span>
              <div className="painel-docente__skeleton-row">
                <div className="painel-docente__skeleton-card painel-docente__skeleton-card--action" />
                <div className="painel-docente__skeleton-card" />
                <div className="painel-docente__skeleton-card" />
              </div>
            </div>
          )}

          {/* Calendário de reservas: busca os próprios dados, então não espera as listas acima */}
          {activeTab === 'calendario' && (
            <div role="tabpanel" id="tabpanel-calendario" aria-labelledby="tab-calendario">
              <CalendarioReservas />
            </div>
          )}

          {/* Conteúdo Principal (C3 e C4) */}
          {!loading && !error && (
            <>
              {/* Seção C3: Meus Laboratórios */}
              {activeTab === 'meus-labs' && (
                <section
                  id="tabpanel-meus-labs"
                  role="tabpanel"
                  aria-labelledby="tab-meus-labs"
                  className="painel-docente__section painel-docente__section--proximas"
                >
                  <div className="painel-docente__section-header">
                    <div>
                      <h2 id="heading-meus-labs" className="painel-docente__section-title">
                        Meus Laboratórios
                      </h2>
                      <p className="painel-docente__section-subtitle">
                        Solicite novos agendamentos e acompanhe suas próximas aulas práticas
                      </p>
                    </div>
                  </div>

                  <div className="painel-docente__proximas-grid">
                    {/* Card "+ Agendar Lab" */}
                    <button
                      type="button"
                      data-tour="btn-agendar"
                      className="painel-docente__agendar-card"
                      onClick={() => setIsModalOpen(true)}
                    >
                      <span className="painel-docente__agendar-icon" aria-hidden="true">
                        +
                      </span>
                      <span className="painel-docente__agendar-title">+ Agendar Lab</span>
                      <span className="painel-docente__agendar-hint">
                        Escolha turma, laboratório, data e horário
                      </span>
                    </button>

                    {proximas.length > 0 ? (
                      <div className="painel-docente__carousel-col">
                        <Carousel ariaLabel="Próximas reservas">
                          {proximas.map((reserva) => (
                            <ReservaCard
                              key={reserva.bloco_id ?? reserva.id}
                              reserva={reserva}
                              variant="proxima"
                              onVerDetalhes={setReservaSelecionada}
                              onComecarAula={handleComecarAula}
                              onFinalizarAula={handleFinalizarAula}
                            />
                          ))}
                        </Carousel>
                      </div>
                    ) : (
                      <div className="painel-docente__empty-box">
                        <p className="painel-docente__empty-title">
                          Nenhuma reserva para os próximos dias
                        </p>
                        <p className="painel-docente__empty-text">
                          Clique em <strong>+ Agendar Lab</strong> ao lado para solicitar um
                          laboratório.
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Seção C4: Histórico */}
              {activeTab === 'historico' && (
                <section
                  id="tabpanel-historico"
                  role="tabpanel"
                  aria-labelledby="tab-historico"
                  className="painel-docente__section painel-docente__section--historico"
                >
                  <div className="painel-docente__section-header">
                    <div>
                      <h2 id="heading-historico" className="painel-docente__section-title">
                        Histórico
                      </h2>
                      <p className="painel-docente__section-subtitle">
                        Consulte reservas anteriores, códigos de agendamento e status
                      </p>
                    </div>

                    <div className="painel-docente__historico-controls">
                      <SearchField
                        id="busca-historico"
                        label="Buscar no histórico"
                        placeholder="Buscar por disciplina, lab ou código..."
                        value={buscaHistorico}
                        onChange={setBuscaHistorico}
                        clearable={false}
                        className="painel-docente__search-wrapper"
                      />

                      <button
                        type="button"
                        className="painel-docente__ver-detalhes-btn"
                        onClick={() => setHistoricoListaAberto(true)}
                      >
                        Ver Detalhes
                      </button>
                    </div>
                  </div>

                  {historicoFiltrado.length > 0 ? (
                    <Carousel ariaLabel="Histórico de reservas">
                      {historicoFiltrado.map((reserva) => (
                        <ReservaCard
                          key={reserva.bloco_id ?? reserva.id}
                          reserva={reserva}
                          variant="historico"
                          onVerDetalhes={setReservaSelecionada}
                        />
                      ))}
                    </Carousel>
                  ) : (
                    <div className="painel-docente__empty-box">
                      <p className="painel-docente__empty-title">
                        Nenhum agendamento encontrado no histórico
                      </p>
                      <p className="painel-docente__empty-text">
                        {buscaHistorico
                          ? `Não encontramos resultados para "${buscaHistorico}".`
                          : 'Suas reservas concluídas aparecerão aqui.'}
                      </p>
                      {buscaHistorico && (
                        <button
                          type="button"
                          className="painel-docente__clear-search-btn"
                          onClick={() => setBuscaHistorico('')}
                        >
                          Limpar busca
                        </button>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {/* Modal do Wizard "+ Agendar Lab" (C3 / W1) */}
          <AgendarLabModal
            open={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onCriada={() => setReloadTick((prev) => prev + 1)}
          />

          {/* Modal "Ver Detalhes" do Histórico (C4) */}
          <Modal
            open={historicoListaAberto}
            onClose={() => setHistoricoListaAberto(false)}
            size="lg"
            title={`Detalhes do Histórico (${historicoFiltrado.length})`}
            footer={<Button onClick={() => setHistoricoListaAberto(false)}>Fechar</Button>}
          >
            <DataTable
              ariaLabel="Detalhes do Histórico"
              data={historicoFiltrado}
              rowKey="id"
              emptyTitle="Nenhum agendamento encontrado no histórico"
              columns={[
                {
                  key: 'codigo',
                  header: 'Código',
                  sortable: true,
                  render: (item) => <code>{item.codigo}</code>,
                },
                {
                  key: 'laboratorio',
                  header: 'Laboratório',
                  sortable: true,
                  sortValue: (item) => item.laboratorio?.nome ?? '',
                  render: (item) => item.laboratorio?.nome ?? '—',
                },
                {
                  key: 'disciplina',
                  header: 'Disciplina / Turma',
                  sortable: true,
                  render: (item) => `${item.disciplina} (${item.periodo_turma})`,
                },
                {
                  key: 'data',
                  header: 'Data e Hora',
                  sortable: true,
                  render: (item) =>
                    `${formatRelativeDate(item.data)} · ${item.hora_inicio}–${item.hora_fim}`,
                },
                {
                  key: 'status',
                  header: 'Status',
                  sortable: true,
                  render: (item) => getStatusLabel(item.status),
                },
              ]}
            />
          </Modal>

          {/* Modal Completo de Detalhes da Reserva com Cancelamento */}
          <ReservaDetalhesModal
            open={Boolean(reservaSelecionada)}
            reserva={reservaSelecionada}
            onClose={() => setReservaSelecionada(null)}
            onCancelada={handleReservaCancelada}
          />

          {/* Modal de Feedback pós-aula */}
          <ModalFeedbackLab
            open={Boolean(feedbackModalReserva)}
            reserva={feedbackModalReserva}
            onClose={() => setFeedbackModalReserva(null)}
            onFeedbackEnviado={() => setReloadTick((prev) => prev + 1)}
          />
        </div>
      )}
    </AppShell>
  );
}
