import { render, screen } from '@testing-library/react';
import { Icon } from '@/shared/ui/Icon';
import { Badge } from './index.js';

describe('Badge', () => {
  it('renderiza o texto com o tom informado', () => {
    const { container } = render(<Badge tone="success">Aprovada</Badge>);
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('ui-badge', 'ui-badge--success');
  });

  it('renderiza ponto de status e ícone decorativos quando informados', () => {
    const { container } = render(
      <Badge tone="danger" dot icon={<Icon name="alert" size={12} />} expandOnHover>
        Em aula
      </Badge>,
    );

    expect(screen.getByText('Em aula')).toBeInTheDocument();
    expect(container.querySelector('.ui-badge__dot')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.ui-badge__icon')).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstChild).toHaveClass('ui-badge--expandable');
  });
});
