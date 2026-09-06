import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useViewer } from './useViewer';
it('creates one history entry for a viewer session and closes on browser back', () => {
  history.replaceState({}, '', '/?r=pics');
  const before = history.length;
  const { result } = renderHook(() => useViewer());
  act(() => result.current[1]({ id: 'a' }));
  act(() => result.current[1]({ id: 'b' }));
  expect(history.length).toBe(before + 1);
  expect(result.current[0].id).toBe('b');
  act(() => { history.replaceState({}, '', '/?r=pics'); window.dispatchEvent(new PopStateEvent('popstate')); });
  expect(result.current[0]).toBe(null);
});
