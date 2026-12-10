import { Button } from '@/shared/ui/Button';
import './PassoDataHorario.css';

const TURNOS_TIMELINE = [
  { chave: 'MANHA', nome: 'Manhã', inicio: '07:30', fim: '12:40' },
  { chave: 'TARDE', nome: 'Tarde', inicio: '13:00', fim: '17:20' },
  { chave: 'NOITE', nome: 'Noite', inicio: '18:30', fim: '22:00' },
];

// onPedirTroca e podePedirTroca vêm do passo: o botão ↻ só aparece nos horários confirmados de
// outros professores, que o Docente pode pedir em troca.
export function TimelineDia({
  ocupados = [],
  gruposSelecionados = [],
  onPedirTroca,
  podePedirTroca = () => false,
}) {
  const trocaHabilitada = typeof onPedirTroca === 'function';

  return (
    <div className="timeline-dia" aria-label="Linha do tempo de ocupação do dia">
      <div className="timeline-dia__header">
        <h5 className="timeline-dia__title">Ocupação do laboratório no dia</h5>
        {trocaHabilitada && (
          <p className="timeline-dia__swap-hint">
            Horário ocupado? Use <span aria-hidden="true">↻</span> <strong>Pedir troca</strong> no
            horário confirmado de outro professor.
          </p>
        )}
      </div>

      <div className="timeline-dia__turnos">
        {TURNOS_TIMELINE.map((turno) => {
          const ocupadosDoTurno = (ocupados || []).filter((item) => {
            const hIni = item.hora_inicio || item.inicio;
            return hIni && hIni >= turno.inicio && hIni < turno.fim;
          });

          const gruposDoTurno = (gruposSelecionados || []).filter((g) => {
            return (
              g.hora_inicio &&
              g.hora_fim &&
              g.hora_inicio >= turno.inicio &&
              g.hora_inicio < turno.fim
            );
          });

          const temOcupacao = ocupadosDoTurno.length > 0 || gruposDoTurno.length > 0;

          return (
            <div key={turno.chave} className="timeline-dia__turno-card">
              <div className="timeline-dia__turno-header">
                <span className="timeline-dia__turno-name">{turno.nome}</span>
                <span className="timeline-dia__turno-range">
                  {turno.inicio} – {turno.fim}
                </span>
              </div>

              <div className="timeline-dia__slots">
                {/* Grupos do próprio rascunho em edição */}
                {gruposDoTurno.map((g, idx) => (
                  <div
                    key={`meu-grupo-${idx}`}
                    className="timeline-dia__slot timeline-dia__slot--draft"
                  >
                    <div className="timeline-dia__slot-info">
                      <span className="timeline-dia__slot-badge timeline-dia__slot-badge--draft">
                        Seu agendamento
                      </span>
                      <strong className="timeline-dia__slot-title">
                        Grupo {g.grupo || idx + 1} ({g.qtd_alunos} alunos)
                      </strong>
                      <span className="timeline-dia__slot-time">
                        {g.hora_inicio} – {g.hora_fim}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Blocos já reservados/ocupados no laboratório */}
                {ocupadosDoTurno.map((oc, idx) => {
                  const isPendente = oc.status === 'PENDENTE';

                  return (
                    <div
                      key={`ocupado-${idx}`}
                      className="timeline-dia__slot timeline-dia__slot--occupied"
                    >
                      <div className="timeline-dia__slot-info">
                        {isPendente ? (
                          <span className="timeline-dia__slot-badge timeline-dia__slot-badge--pending">
                            Em análise
                          </span>
                        ) : (
                          <span className="timeline-dia__slot-badge timeline-dia__slot-badge--confirmed">
                            Confirmado
                          </span>
                        )}
                        <strong className="timeline-dia__slot-title">
                          {oc.disciplina || 'Aula reservada'}
                        </strong>
                        <span className="timeline-dia__slot-meta">
                          {oc.codigo && (
                            <>
                              <code>{oc.codigo}</code>
                              {' · '}
                            </>
                          )}
                          {oc.docente_nome && `${oc.docente_nome} · `}
                          {oc.hora_inicio || oc.inicio} – {oc.hora_fim || oc.fim}
                        </span>
                      </div>
                      <div className="timeline-dia__slot-side">
                        <div
                          className="timeline-dia__buffer-hint"
                          title="Intervalo de segurança técnico de 5 min"
                        >
                          +5 min buffer
                        </div>
                        {trocaHabilitada && podePedirTroca(oc) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="timeline-dia__swap-btn"
                            onClick={() => onPedirTroca(oc)}
                            aria-label={`Pedir troca do horário ${oc.hora_inicio || oc.inicio} de ${oc.docente_nome || 'outro professor'}`}
                          >
                            <span aria-hidden="true">↻</span> Pedir troca
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {!temOcupacao && (
                  <div className="timeline-dia__slot timeline-dia__slot--free">
                    <span className="timeline-dia__free-label">Horário livre</span>
                    <span className="timeline-dia__free-hint">
                      Nenhuma aula agendada neste turno.
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
