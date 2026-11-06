import './Card.css';

export function Card({ className, children }) {
  return <section className={['ui-card', className].filter(Boolean).join(' ')}>{children}</section>;
}
