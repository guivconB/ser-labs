import './SectionHeader.css';

// Título e subtítulo de uma seção do painel, com um espaço à direita para filtros e ações
export function SectionHeader({ id, title, subtitle, children }) {
  return (
    <div className="ui-section-header">
      <div>
        <h2 id={id} className="ui-section-header__title">
          {title}
        </h2>
        {subtitle && <p className="ui-section-header__subtitle">{subtitle}</p>}
      </div>
      {children && <div className="ui-section-header__actions">{children}</div>}
    </div>
  );
}
