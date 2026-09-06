import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { expect, it, vi } from 'vitest';
import { useDialog } from './useDialog';
function Dialog({ onClose }) {
  const ref = useRef();
  useDialog(ref, true, onClose);
  return <div ref={ref} role="dialog" tabIndex={-1}><button>Inside</button></div>;
}
it('focuses and locks an open dialog, closes on Escape, restores focus and scrolling', () => {
  const trigger = document.createElement('button'); document.body.append(trigger); trigger.focus();
  const onClose = vi.fn();
  const { unmount } = render(<Dialog onClose={onClose} />);
  expect(screen.getByRole('dialog')).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
  unmount();
  expect(trigger).toHaveFocus();
  expect(document.body.style.overflow).toBe('');
  trigger.remove();
});
