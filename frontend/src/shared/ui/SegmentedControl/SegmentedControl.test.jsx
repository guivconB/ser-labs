import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedControl } from './SegmentedControl.jsx';

const OPTIONS = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'SAUDE', label: 'Saúde' },
];

describe('SegmentedControl', () => {
  it('mostra as opções num grupo de rádio e marca a escolhida', () => {
    render(
      <SegmentedControl options={OPTIONS} value="SAUDE" onChange={() => {}} ariaLabel="Área" />,
    );

    expect(screen.getByRole('radiogroup', { name: 'Área' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Saúde' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Todos' })).not.toBeChecked();
  });

  it('avisa qual opção foi escolhida', () => {
    const onChange = jest.fn();
    render(
      <SegmentedControl options={OPTIONS} value="TODOS" onChange={onChange} ariaLabel="Área" />,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Saúde' }));

    expect(onChange).toHaveBeenCalledWith('SAUDE');
  });
});
