import { Badge } from '@/shared/ui/Badge';
import { AREA_LABEL } from '../model/areas.js';
import './LabStatusCard.css';

const SITUACAO_LABEL = Object.freeze({
  EM_AULA: 'Em aula',
  LIVRE: 'Livre',
  EM_MANUTENCAO: 'Em manutenção',
});

const SITUACAO_TONE = Object.freeze({
  EM_AULA: 'danger',
  LIVRE: 'success',
  EM_MANUTENCAO: 'warning',
});

function Detalhes({ status }) {
  if (status.situacao === 'EM_AULA') {
    return (
      <>
        <p className="lab-status-card__line">
          <strong>{status.disciplina}</strong>
        </p>
        <p className="lab-status-card__line">{status.docente}</p>
        <p className="lab-status-card__line">
          {status.hora_inicio} – {status.hora_fim}
        </p>
      </>
    );
  }

  if (status.situacao === 'EM_MANUTENCAO') {
    return <p className="lab-status-card__line">Indisponível para reservas</p>;
  }

  return (
    <p className="lab-status-card__line">
      {status.proxima_reserva
        ? `Próxima reserva às ${status.proxima_reserva}`
        : 'Sem reservas para hoje'}
    </p>
  );
}

// Card do painel ao vivo: um laboratório e o que está acontecendo nele agora.
// Recebe um item de getStatusAoVivo() (laboratório + status).
export function LabStatusCard({ laboratorio }) {
  const { status } = laboratorio;
  const situacao = status?.situacao ?? 'LIVRE';

  return (
    <article
      className={`lab-status-card lab-status-card--${situacao.toLowerCase().replace('_', '-')}`}
      aria-label={`${laboratorio.nome}: ${SITUACAO_LABEL[situacao]}`}
    >
      <header className="lab-status-card__header">
        <span className="lab-status-card__area">
          {AREA_LABEL[laboratorio.area_codigo] ?? laboratorio.area_codigo}
        </span>
        <Badge
          tone={SITUACAO_TONE[situacao] ?? 'neutral'}
          dot={situacao === 'EM_AULA'}
          className="lab-status-card__badge"
        >
          {SITUACAO_LABEL[situacao]}
        </Badge>
      </header>

      <h3 className="lab-status-card__name">{laboratorio.nome}</h3>
      <p className="lab-status-card__place">{laboratorio.localizacao}</p>

      <div className="lab-status-card__details">
        <Detalhes status={{ ...status, situacao }} />
      </div>
    </article>
  );
}
