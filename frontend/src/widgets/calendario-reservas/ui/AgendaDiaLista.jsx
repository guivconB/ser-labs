import { getStatusLabel, getStatusModifier } from '@/entities/reserva';
import { formatDayAriaLabel } from '@/shared/ui/Calendar';
import { Button } from '@/shared/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import './CalendarioReservas.css';

function tituloDoDia(dia) {
  const texto = formatDayAriaLabel(dia);
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : dia;
}

function Aula({ item, ocupado, onComecarAula, onFinalizarAula }) {
  if (item.situacao_aula === 'EM_ANDAMENTO') {
    return (
      <div className="agenda-dia__aula">
        <span className="agenda-dia__em-andamento">
          <span className="agenda-dia__em-andamento-ponto" aria-hidden="true" />
          Em andamento
        </span>
        <Button size="sm" variant="outline" loading={ocupado} onClick={() => onFinalizarAula(item)}>
          Finalizar aula
        </Button>
      </div>
    );
  }

  if (item.situacao_aula === 'FINALIZADA') {
    return (
      <div className="agenda-dia__aula">
        <span className="agenda-dia__concluida">Aula concluída</span>
      </div>
    );
  }

  return (
    <div className="agenda-dia__aula">
      <Button size="sm" loading={ocupado} onClick={() => onComecarAula(item)}>
        Começar aula
      </Button>
    </div>
  );
}

// Agenda do dia escolhido: um cartão por bloco ocupado, em ordem de horário.
export function AgendaDiaLista({
  dia,
  itens,
  carregando,
  erro,
  onTentarDeNovo,
  podeGerenciarAula,
  aulaEmAcao,
  onComecarAula,
  onFinalizarAula,
}) {
  const quantidade = itens.length;

  return (
    <section className="agenda-dia" aria-labelledby="agenda-dia-titulo" aria-live="polite">
      <header className="agenda-dia__cabecalho">
        <h3 id="agenda-dia-titulo" className="agenda-dia__titulo">
          {tituloDoDia(dia)}
        </h3>
        {!carregando && !erro && (
          <p className="agenda-dia__contagem">
            {quantidade === 0
              ? 'Sem reservas'
              : `${quantidade} ${quantidade === 1 ? 'reserva' : 'reservas'}`}
          </p>
        )}
      </header>

      {erro && <ErrorState message={erro} onRetry={onTentarDeNovo} />}

      {!erro && carregando && <LoadingState label="Carregando as reservas do dia..." count={2} />}

      {!erro && !carregando && quantidade === 0 && (
        <EmptyState title="Nenhuma reserva para este dia">
          Escolha outro dia no calendário ou mude os filtros.
        </EmptyState>
      )}

      {!erro && !carregando && quantidade > 0 && (
        <ul className="agenda-dia__lista">
          {itens.map((item) => (
            <li key={item.chave} className="agenda-dia__item">
              <p className="agenda-dia__horario">
                <span className="sr-only">Horário: </span>
                {item.hora_inicio} às {item.hora_fim}
              </p>

              <div className="agenda-dia__corpo">
                <div className="agenda-dia__linha-titulo">
                  <h4 className="agenda-dia__lab">{item.laboratorio_nome ?? 'Laboratório'}</h4>
                  <span
                    className={`agenda-dia__status agenda-dia__status--${getStatusModifier(item.status)}`}
                  >
                    {getStatusLabel(item.status)}
                  </span>
                </div>

                <dl className="agenda-dia__detalhes">
                  {item.docente_nome && (
                    <div>
                      <dt>Docente</dt>
                      <dd>{item.docente_nome}</dd>
                    </div>
                  )}
                  {(item.disciplina || item.curso) && (
                    <div>
                      <dt>{item.disciplina && item.curso ? 'Disciplina / Curso' : 'Disciplina'}</dt>
                      <dd>{[item.disciplina, item.curso].filter(Boolean).join(' · ')}</dd>
                    </div>
                  )}
                  {item.codigo && (
                    <div>
                      <dt>Código</dt>
                      <dd>
                        <code>{item.codigo}</code>
                      </dd>
                    </div>
                  )}
                </dl>

                {podeGerenciarAula(item) && (
                  <Aula
                    item={item}
                    ocupado={aulaEmAcao === item.chave}
                    onComecarAula={onComecarAula}
                    onFinalizarAula={onFinalizarAula}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
