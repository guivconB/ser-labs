import { useEffect, useState } from 'react';
import { ReservaCard, getHistorico, getMinhasReservas, getStatusLabel } from '@/entities/reserva';
import { useSession } from '@/entities/user';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { Carousel } from '@/shared/ui/Carousel';
import { AppShell } from '@/widgets/app-shell';
import './PainelDocentePage.css';

export function PainelDocentePage() {
  const { user } = useSession();
  const userId = user?.id;
  const [proximas, setProximas] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [buscaHistorico, setBuscaHistorico] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  // O modal de detalhes mostra a lista do histórico ou uma reserva (nunca os dois)
  const [historicoListaAberto, setHistoricoListaAberto] = useState(false);
  const [reservaSelecionada, setReservaSelecionada] = useState(null);
  const detalhesAbertos = historicoListaAberto || reservaSelecionada !== null;

  const fecharDetalhes = () => {
    setHistoricoListaAberto(false);
    setReservaSelecionada(null);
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
  }, [userId, reloadTick]);

  useEffect(() => {
    if (!wizardOpen && !detalhesAbertos) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setWizardOpen(false);
        setHistoricoListaAberto(false);
        setReservaSelecionada(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [wizardOpen, detalhesAbertos]);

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
    <AppShell titulo="Painel do Docente">
      {({ activeTab }) => (
        <div className="painel-docente">
          {/* Estado de Erro (C5) */}
          {error && (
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
          {loading && !error && (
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
                      className="painel-docente__agendar-card"
                      onClick={() => setWizardOpen(true)}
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
                              key={reserva.id}
                              reserva={reserva}
                              variant="proxima"
                              onVerDetalhes={setReservaSelecionada}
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
                      <div className="painel-docente__search-wrapper">
                        <label htmlFor="busca-historico" className="sr-only">
                          Buscar no histórico
                        </label>
                        <input
                          id="busca-historico"
                          type="search"
                          className="painel-docente__search-input"
                          placeholder="Buscar por disciplina, lab ou código..."
                          value={buscaHistorico}
                          onChange={(e) => setBuscaHistorico(e.target.value)}
                        />
                      </div>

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
                          key={reserva.id}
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

          {/* Modal Placeholder do Wizard "+ Agendar Lab" (C3) */}
          {wizardOpen && (
            <div
              className="painel-docente__modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-wizard-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setWizardOpen(false);
              }}
            >
              <div className="painel-docente__modal">
                <h3 id="modal-wizard-title" className="painel-docente__modal-title">
                  Agendar Laboratório
                </h3>
                <p className="painel-docente__modal-text">
                  O assistente (1. Turma → 2. Laboratório → 3. Data → 4. Horário → Confirmação) será
                  habilitado na próxima etapa de implementação.
                </p>
                <div className="painel-docente__modal-actions">
                  <Button onClick={() => setWizardOpen(false)}>Fechar</Button>
                </div>
              </div>
            </div>
          )}

          {/* Modal "Ver Detalhes" do Histórico ou de uma Reserva (C4) */}
          {detalhesAbertos && (
            <div
              className="painel-docente__modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-detalhes-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) fecharDetalhes();
              }}
            >
              <div className="painel-docente__modal painel-docente__modal--wide">
                {historicoListaAberto ? (
                  <>
                    <h3 id="modal-detalhes-title" className="painel-docente__modal-title">
                      Detalhes do Histórico ({historicoFiltrado.length})
                    </h3>
                    <div className="painel-docente__table-wrapper">
                      <table className="painel-docente__table">
                        <thead>
                          <tr>
                            <th>Código</th>
                            <th>Laboratório</th>
                            <th>Disciplina / Turma</th>
                            <th>Data e Hora</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {historicoFiltrado.map((item) => (
                            <tr key={item.id}>
                              <td>
                                <code>{item.codigo}</code>
                              </td>
                              <td>{item.laboratorio?.nome}</td>
                              <td>
                                {item.disciplina} ({item.periodo_turma})
                              </td>
                              <td>
                                {formatRelativeDate(item.data)} · {item.hora_inicio}–{item.hora_fim}
                              </td>
                              <td>{getStatusLabel(item.status)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <>
                    <h3 id="modal-detalhes-title" className="painel-docente__modal-title">
                      Reserva {reservaSelecionada.codigo}
                    </h3>
                    <dl className="painel-docente__modal-dl">
                      <div>
                        <dt>Laboratório</dt>
                        <dd>{reservaSelecionada.laboratorio?.nome}</dd>
                      </div>
                      <div>
                        <dt>Data e Horário</dt>
                        <dd>
                          {formatRelativeDate(reservaSelecionada.data)} (
                          {reservaSelecionada.hora_inicio} – {reservaSelecionada.hora_fim})
                        </dd>
                      </div>
                      <div>
                        <dt>Curso / Disciplina</dt>
                        <dd>
                          {reservaSelecionada.curso} · {reservaSelecionada.disciplina}
                        </dd>
                      </div>
                      <div>
                        <dt>Turma / Qtd. Alunos</dt>
                        <dd>
                          {reservaSelecionada.periodo_turma} · {reservaSelecionada.qtd_alunos}{' '}
                          alunos
                        </dd>
                      </div>
                      <div>
                        <dt>PAPS</dt>
                        <dd>{reservaSelecionada.pap_codigo ?? 'Não aplicável'}</dd>
                      </div>
                      <div>
                        <dt>Status</dt>
                        <dd>{getStatusLabel(reservaSelecionada.status)}</dd>
                      </div>
                    </dl>
                  </>
                )}

                <div className="painel-docente__modal-actions">
                  <Button onClick={fecharDetalhes}>Fechar</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
