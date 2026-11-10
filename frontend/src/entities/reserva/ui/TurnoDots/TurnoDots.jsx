import './TurnoDots.css';

const LABELS_STATUS = {
  LIVRE: 'livre',
  QUASE_OCUPADO: 'quase ocupada',
  OCUPADO: 'ocupada',
  INDISPONIVEL: 'indisponível',
};

const MODIFIERS = {
  LIVRE: 'turno-dots__dot--livre',
  QUASE_OCUPADO: 'turno-dots__dot--quase-ocupado',
  OCUPADO: 'turno-dots__dot--ocupado',
};

export function TurnoDots({ turnos, className = '' }) {
  if (!turnos || typeof turnos !== 'object') {
    return null;
  }

  const manhaStatus = turnos.MANHA || 'LIVRE';
  const tardeStatus = turnos.TARDE || 'LIVRE';
  const noiteStatus = turnos.NOITE || 'LIVRE';

  const manhaClass = MODIFIERS[manhaStatus] || 'turno-dots__dot--indisponivel';
  const tardeClass = MODIFIERS[tardeStatus] || 'turno-dots__dot--indisponivel';
  const noiteClass = MODIFIERS[noiteStatus] || 'turno-dots__dot--indisponivel';

  const textoAcessivel = `Turnos: Manhã ${LABELS_STATUS[manhaStatus] || manhaStatus}, Tarde ${LABELS_STATUS[tardeStatus] || tardeStatus}, Noite ${LABELS_STATUS[noiteStatus] || noiteStatus}.`;

  return (
    <div className={`turno-dots ${className}`.trim()} aria-hidden="true" title={textoAcessivel}>
      <span className={`turno-dots__dot ${manhaClass}`} />
      <span className={`turno-dots__dot ${tardeClass}`} />
      <span className={`turno-dots__dot ${noiteClass}`} />
      <span className="sr-only">{textoAcessivel}</span>
    </div>
  );
}
