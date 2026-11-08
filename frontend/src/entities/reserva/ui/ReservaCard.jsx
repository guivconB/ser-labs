import { useState } from 'react';
import { formatRelativeDate } from '@/shared/lib';
import { STATUS_LABEL, getAreaLabel, getStatusLabel } from '../model/labels.js';
import './ReservaCard.css';

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Falha da API assíncrona; tenta fallback síncrono abaixo
    }
  }

  // Fallback para quando a página não está em HTTPS (ex.: acesso por IP na rede)
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  textarea.setAttribute('readonly', '');
  document.body.appendChild(textarea);
  try {
    textarea.select();
    return Boolean(document.execCommand('copy'));
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

export function ReservaCard({ reserva, variant = 'proxima', onVerDetalhes }) {
  const [copyFeedback, setCopyFeedback] = useState('idle');

  const areaCodigo = reserva.laboratorio?.area_codigo;
  const areaNome = getAreaLabel(areaCodigo);
  const statusLabel = getStatusLabel(reserva.status);
  // Só status conhecidos ganham cor; o resto (vazio ou inesperado) fica neutro
  const statusKey = String(reserva.status ?? '')
    .trim()
    .toUpperCase();
  const statusClass = STATUS_LABEL[statusKey]
    ? `reserva-card__status--${statusKey.toLowerCase()}`
    : 'reserva-card__status--desconhecido';
  const dataRelativa = formatRelativeDate(reserva.data);

  const handleCopyCodigo = async () => {
    if (!reserva.codigo) return;
    const ok = await copyToClipboard(reserva.codigo);
    if (ok) {
      setCopyFeedback('copied');
      setTimeout(() => setCopyFeedback('idle'), 2000);
    } else {
      setCopyFeedback('manual');
      setTimeout(() => setCopyFeedback('idle'), 2000);
    }
  };

  return (
    <article
      className={[
        'reserva-card',
        `reserva-card--${variant}`,
        areaCodigo ? `reserva-card--area-${areaCodigo.toLowerCase()}` : null,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`Reserva ${reserva.disciplina} em ${reserva.laboratorio?.nome}`}
    >
      <header className="reserva-card__header">
        <span
          className={[
            'reserva-card__area-chip',
            areaCodigo === 'SAUDE' && 'reserva-card__area-chip--saude',
            areaCodigo === 'TI' && 'reserva-card__area-chip--ti',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {areaNome}
        </span>

        <span className={`reserva-card__status ${statusClass}`}>{statusLabel}</span>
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
              {copyFeedback === 'copied'
                ? 'Copiado!'
                : copyFeedback === 'manual'
                  ? 'Copie manualmente'
                  : 'Copiar'}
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
