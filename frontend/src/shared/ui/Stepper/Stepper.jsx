import './Stepper.css';

/**
 * Componente Stepper de barras horizontais para wizards e fluxos em etapas.
 *
 * @example
 * <Stepper
 *   steps={['Turma', 'Laboratório', 'Data e hora', 'Revisão']}
 *   current={1}
 *   ariaLabel="Progresso do agendamento"
 * />
 *
 * @param {Object} props
 * @param {string[]} props.steps - Nomes de cada passo (ex: ['Turma', 'Laboratório', 'Data e hora', 'Revisão'])
 * @param {number} props.current - Índice do passo atual (inicia em 0)
 * @param {boolean} [props.showLabels=false] - Se true, exibe os nomes dos passos visualmente; se false, apenas para leitor de tela
 * @param {string} [props.ariaLabel='Progresso'] - Rótulo acessível da lista de passos no <ol>
 * @param {string} [props.className=''] - Classes CSS adicionais
 */
export function Stepper({
  steps = [],
  current = 0,
  showLabels = false,
  ariaLabel = 'Progresso',
  className = '',
}) {
  const total = steps.length;
  const safeCurrent = total > 0 ? Math.max(0, Math.min(current, total - 1)) : 0;

  return (
    <ol className={`ui-stepper ${className}`.trim()} aria-label={ariaLabel}>
      {steps.map((step, index) => {
        const isCompleted = index < safeCurrent;
        const isCurrent = index === safeCurrent;

        let statusClass = 'ui-stepper__step--upcoming';
        let barClass = 'ui-stepper__bar--upcoming';
        let statusSuffix = '';

        if (isCompleted) {
          statusClass = 'ui-stepper__step--completed';
          barClass = 'ui-stepper__bar--completed';
          statusSuffix = ', concluído';
        } else if (isCurrent) {
          statusClass = 'ui-stepper__step--current';
          barClass = 'ui-stepper__bar--current';
          statusSuffix = ', atual';
        }

        return (
          <li
            key={index}
            className={`ui-stepper__step ${statusClass}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <div className={`ui-stepper__bar ${barClass}`} aria-hidden="true">
              <div className="ui-stepper__bar-fill" />
            </div>
            {showLabels && (
              <span className="ui-stepper__label" aria-hidden="true">
                {step}
              </span>
            )}
            <span className="sr-only">
              {`Passo ${index + 1} de ${total}: ${step}${statusSuffix}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
