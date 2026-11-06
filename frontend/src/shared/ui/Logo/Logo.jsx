import './Logo.css';

// Aproximação em SVG/texto do logotipo. Troque pelo arquivo oficial quando o time o disponibilizar.
export function Logo({ className }) {
  return (
    <div
      className={['ui-logo', className].filter(Boolean).join(' ')}
      role="img"
      aria-label="SERLABS"
    >
      <svg viewBox="0 0 76 71" aria-hidden="true" focusable="false">
        <circle cx="41" cy="44" r="11" />
        <circle cx="31" cy="18" r="6" />
        <circle cx="39" cy="3" r="3" />
        <circle cx="19" cy="62" r="6" />
        <circle cx="2" cy="67" r="2.5" />
        <circle cx="69" cy="53" r="6" />
        <circle cx="71" cy="67" r="2.5" />
      </svg>
      <span className="ui-logo__text" aria-hidden="true">
        SERLABS
      </span>
    </div>
  );
}
