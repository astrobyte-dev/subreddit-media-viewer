import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useSubredditSearch } from './useSubredditSearch';
import { searchSubreddits } from '../utils/api';
vi.mock('../utils/api', () => ({ searchSubreddits: vi.fn() }));

it('cancels stale search and reports Reddit errors without hiding direct navigation', async () => {
  let release;
  searchSubreddits.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
    .mockRejectedValueOnce(new Error('Reddit access is not configured.'));
  const { result, rerender, unmount } = renderHook(({ q, open }) => useSubredditSearch(q, open), { initialProps: { q: 'pics', open: true } });
  const signal = searchSubreddits.mock.calls[0][0].signal;
  rerender({ q: 'photography', open: true });
  expect(signal.aborted).toBe(true);
  await waitFor(() => expect(result.current.error).toMatch(/not configured/));
  await act(async () => release({ items: [{ name: 'stale' }] }));
  expect(result.current.items).toEqual([]);
  unmount();
  expect(searchSubreddits.mock.calls.at(-1)[0].signal.aborted).toBe(true);
});
