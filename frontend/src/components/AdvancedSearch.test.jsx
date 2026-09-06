import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import AdvancedSearch, { DEFAULT_ADVANCED } from './AdvancedSearch';
it('does not apply a reset until Apply and rejects inverted durations', () => {
  const apply = vi.fn();
  const reset = vi.fn();
  render(<AdvancedSearch open source="reddit" value={{ ...DEFAULT_ADVANCED, minScore: 100 }} onApply={apply} onReset={reset} />);
  fireEvent.click(screen.getByText('Reset all'));
  expect(reset).not.toHaveBeenCalled();
  expect(apply).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Minimum duration in seconds'), { target: { value: '60' } });
  fireEvent.change(screen.getByLabelText('Maximum duration in seconds'), { target: { value: '15' } });
  expect(screen.getByRole('button', { name: /^Apply/ })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent(/maximum/i);
});
