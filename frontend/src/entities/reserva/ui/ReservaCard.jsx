import { useState } from 'react';
import { formatRelativeDate } from '@/shared/lib';
import './ReservaCard.css';

const AREA_LABEL = Object.freeze({
  SAUDE: 'Saúde',
  TI: 'Tecnologia',
});

const STATUS_LABEL = Object.freeze({
  APROVADA: 'Aprovada',
  PENDENTE: 'Pendente',
  REJEITADA: 'Rejeitada',
  CANCELADA: 'Cancelada',
});

export function ReservaCard({ reserva, variant = 'proxima', onVerDetalhes }) {
  const [copied, setCopied] = useState(false);

  const areaCodigo = reserva.laboratorio?.area_codigo ?? 'TI';
  const areaNome = AREA_LABEL[areaCodigo] ?? areaCodigo;
  const statusKey = (reserva.status ?? 'APROVADA').toUpperCase();
  const statusLabel = STATUS_LABEL[statusKey] ?? reserva.status;
  const dataRelativa = formatRelativeDate(reserva.data);

  const handleCopyCodigo = async () => {
    if (!reserva.codigo) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reserva.codigo);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      className={[
        'reserva-card',
        `reserva-card--${variant}`,
        `reserva-card--area-${areaCodigo.toLowerCase()}`,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`Reserva ${reserva.disciplina} em ${reserva.laboratorio?.nome}`}
    >
      <header className="reserva-card__header">
        <span
          className={[
            'reserva-card__area-chip',
            areaCodigo === 'SAUDE'
              ? 'reserva-card__area-chip--saude'
              : 'reserva-card__area-chip--ti',
          ].join(' ')}
        >
          {areaNome}
        </span>

        <span
          className={[
            'reserva-card__status',
            `reserva-card__status--${statusKey.toLowerCase()}`,
          ].join(' ')}
        >
          {statusLabel}
        </span>
      </header>

      <div className="reserva-card__lab-section">
        <h3 className="reserva-card__lab-name" title={reserva.laboratorio?.nome}>
          {reserva.laboratorio?.nome}
        </h3>
        <div className="reserva-card__datetime">
          <span className="reserva-card__date-badge">{dataRelativa}</span>
          <span className="reserva-card__time-main">{reserva.hora_inicio}</span>
          <span className="reserva-card__time-range">
            ({reserva.hora_inicio} – {reserva.hora_fim})
          </span>
        </div>
      </div>

      <dl className="reserva-card__details">
        <div className="reserva-card__detail-item">
          <dt>Disciplina</dt>
          <dd>{reserva.disciplina}</dd>
        </div>
        <div className="reserva-card__detail-item">
          <dt>Período/Turma</dt>
          <dd>{reserva.periodo_turma}</dd>
        </div>
        <div className="reserva-card__detail-item">
          <dt>PAPS</dt>
          <dd>{reserva.pap_codigo ?? '—'}</dd>
        </div>
        <div className="reserva-card__detail-item">
          <dt>Curso</dt>
          <dd>{reserva.curso}</dd>
        </div>
      </dl>

      <footer className="reserva-card__footer">
        <div className="reserva-card__code-box">
          <span className="reserva-card__code-label">Cód. Agendamento</span>
          <div className="reserva-card__code-row">
            <code className="reserva-card__code-value">{reserva.codigo}</code>
            <button
              type="button"
              className="reserva-card__copy-btn"
              onClick={handleCopyCodigo}
              aria-label={`Copiar código ${reserva.codigo}`}
            >
              {copied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
        </div>

        {onVerDetalhes && (
          <button
            type="button"
            className="reserva-card__details-btn"
            onClick={() => onVerDetalhes(reserva)}
          >
            Detalhes
          </button>
        )}
      </footer>
    </article>
  );
}
