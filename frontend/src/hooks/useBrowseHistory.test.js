import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useBrowseHistory } from './useBrowseHistory';
it('restores source context and truncates forward history after a new search', () => {
  const first = { source: 'reddit', subreddit: 'pics' };
  const second = { source: 'youtube', youtubeQuery: 'landscapes' };
  const { result, rerender } = renderHook(({ snapshot }) => useBrowseHistory(snapshot), { initialProps: { snapshot: first } });
  rerender({ snapshot: second });
  let restored;
  act(() => { restored = result.current.go(-1); });
  expect(restored).toEqual(first);
  rerender({ snapshot: restored });
  expect(result.current.canForward).toBe(true);
  rerender({ snapshot: { source: 'reddit', subreddit: 'nature' } });
  expect(result.current.canForward).toBe(false);
  expect(result.current.canBack).toBe(true);
});
