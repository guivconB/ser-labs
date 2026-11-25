import { Button } from '@/shared/ui/Button';
import './State.css';

// Estados de tela reutilizáveis: vazio, erro (com "tentar de novo") e carregando (esqueleto)

export function EmptyState({ title, children, action }) {
  return (
    <div className="ui-state ui-state--empty">
      <p className="ui-state__title">{title}</p>
      {children && <p className="ui-state__text">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Ops! Algo deu errado', message, onRetry }) {
  return (
    <section className="ui-state ui-state--error" role="alert">
      <div>
        <h2 className="ui-state__title ui-state__title--error">{title}</h2>
        {message && <p className="ui-state__text">{message}</p>}
      </div>
      {onRetry && <Button onClick={onRetry}>Tentar de novo</Button>}
    </section>
  );
}

export function LoadingState({ label = 'Carregando...', count = 6 }) {
  return (
    <div className="ui-state-loading" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="ui-state-loading__grid" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="ui-state-loading__card" />
        ))}
      </div>
    </div>
  );
}
