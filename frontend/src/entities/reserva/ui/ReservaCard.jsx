import { useEffect, useRef, useState } from 'react';
import { formatRelativeDate } from '@/shared/lib';
import { Badge } from '@/shared/ui/Badge';
import { getAreaIllustration } from '../model/areaIllustrations.js';
import { getAreaLabel, getStatusLabel, getStatusModifier } from '../model/labels.js';
import './ReservaCard.css';

const STATUS_BADGE_TONE = Object.freeze({
  APROVADA: 'success',
  PENDENTE: 'warning',
  REJEITADA: 'danger',
  CANCELADA: 'neutral',
});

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

export function ReservaCard({
  reserva,
  variant = 'proxima',
  ilustracaoSrc,
  onVerDetalhes,
  onComecarAula,
  onFinalizarAula,
}) {
  const [copyFeedback, setCopyFeedback] = useState('idle');
  // Um timer por vez: um clique novo reinicia a contagem, e o unmount cancela
  const feedbackTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(feedbackTimerRef.current), []);

  const areaCodigo = reserva.laboratorio?.area_codigo;
  const areaNome = getAreaLabel(areaCodigo);
  const areaTone = areaCodigo === 'SAUDE' ? 'saude' : areaCodigo === 'TI' ? 'ti' : 'neutral';
  const statusLabel = getStatusLabel(reserva.status);
  const statusTone = STATUS_BADGE_TONE[reserva.status] ?? 'neutral';
  const statusClass = `reserva-card__status--${getStatusModifier(reserva.status)}`;
  const illustration = ilustracaoSrc ?? getAreaIllustration(areaCodigo);
  const dataRelativa = formatRelativeDate(reserva.data);
  const isHoje = dataRelativa === 'Hoje';
  const podeGerenciarAula =
    variant === 'proxima' &&
    reserva.status === 'APROVADA' &&
    isHoje &&
    Boolean(onComecarAula || onFinalizarAula);

  const handleCopyCodigo = async () => {
    if (!reserva.codigo) return;
    const ok = await copyToClipboard(reserva.codigo);
    clearTimeout(feedbackTimerRef.current);
    setCopyFeedback(ok ? 'copied' : 'manual');
    feedbackTimerRef.current = setTimeout(() => setCopyFeedback('idle'), 2000);
  };

  return (
    <article
      className={[
        'reserva-card',
        `reserva-card--${variant}`,
        areaCodigo ? `reserva-card--area-${areaCodigo.toLowerCase()}` : null,
        illustration ? 'reserva-card--with-illustration' : null,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`Reserva ${reserva.disciplina} em ${reserva.laboratorio?.nome}`}
    >
      {illustration && (
        <div className="reserva-card__illustration" aria-hidden="true">
          <img src={illustration} alt="" />
        </div>
      )}

      <header className="reserva-card__header">
        <Badge
          tone={areaTone}
          className={[
            'reserva-card__area-chip',
            areaCodigo === 'SAUDE' && 'reserva-card__area-chip--saude',
            areaCodigo === 'TI' && 'reserva-card__area-chip--ti',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {areaNome}
        </Badge>

        <Badge tone={statusTone} className={`reserva-card__status ${statusClass}`}>
          {statusLabel}
        </Badge>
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

      {podeGerenciarAula && (
        <div className="reserva-card__aula-section">
          {reserva.situacao_aula === 'EM_ANDAMENTO' ? (
            <div className="reserva-card__aula-row">
              <span className="reserva-card__em-andamento-badge">
                <span className="reserva-card__em-andamento-dot" aria-hidden="true" />
                Em andamento
              </span>
              <button
                type="button"
                className="reserva-card__aula-btn reserva-card__aula-btn--finalizar"
                onClick={() => onFinalizarAula?.(reserva)}
              >
                Finalizar aula
              </button>
            </div>
          ) : reserva.situacao_aula === 'FINALIZADA' ? (
            <div className="reserva-card__aula-row">
              <span className="reserva-card__aula-concluida-badge">Aula concluída</span>
            </div>
          ) : (
            <button
              type="button"
              className="reserva-card__aula-btn reserva-card__aula-btn--comecar"
              onClick={() => onComecarAula?.(reserva)}
            >
              Começar aula
            </button>
          )}
        </div>
      )}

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
