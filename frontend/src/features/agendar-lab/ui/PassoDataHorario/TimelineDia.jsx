import { Button } from '@/shared/ui/Button';
import './PassoDataHorario.css';

const TURNOS_TIMELINE = [
  { chave: 'MANHA', nome: 'Manhã', inicio: '07:30', fim: '12:40' },
  { chave: 'TARDE', nome: 'Tarde', inicio: '13:00', fim: '17:20' },
  { chave: 'NOITE', nome: 'Noite', inicio: '18:30', fim: '22:00' },
];

export function TimelineDia({ ocupados = [], gruposSelecionados = [] }) {
  return (
    <div className="timeline-dia" aria-label="Linha do tempo de ocupação do dia">
      <div className="timeline-dia__header">
        <h5 className="timeline-dia__title">Ocupação do laboratório no dia</h5>
        <div className="timeline-dia__action-wrap">
          <Button
            variant="outline"
            size="sm"
            disabled
            title="Em breve"
            className="timeline-dia__swap-btn"
          >
            ↻ Solicitar troca
          </Button>
        </div>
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
                      <div
                        className="timeline-dia__buffer-hint"
                        title="Intervalo de segurança técnico de 5 min"
                      >
                        +5 min buffer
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
