import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMediaListing } from './useMediaListing';

describe('useMediaListing', () => {
  it('counts empty pages so automatic scanning can be bounded independently of item count', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({ items: [], after: 'p2' }).mockResolvedValueOnce({ items: [], after: 'p3' });
    const { result } = renderHook(() => useMediaListing(fetchPage));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.pagesLoaded).toBe(1);
    await act(async () => result.current.loadMore());
    expect(result.current.pagesLoaded).toBe(2);
  });
  it('cancels obsolete requests and cannot append an old page to a new feed', async () => {
    let finishPage;
    let pageSignal;
    const first = vi.fn(({ after, signal }) => {
      if (!after) return Promise.resolve({ items: [{ id: 'old' }], after: 'page2' });
      pageSignal = signal;
      return new Promise((resolve) => { finishPage = resolve; });
    });
    const second = vi.fn().mockResolvedValue({ items: [{ id: 'new' }], after: null });
    const { result, rerender } = renderHook(({ fetchPage }) => useMediaListing(fetchPage), { initialProps: { fetchPage: first } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => { result.current.loadMore(); result.current.loadMore(); });
    expect(first).toHaveBeenCalledTimes(2);
    rerender({ fetchPage: second });
    await waitFor(() => expect(result.current.items[0]?.id).toBe('new'));
    expect(pageSignal.aborted).toBe(true);
    await act(async () => finishPage({ items: [{ id: 'stale' }], after: 'page3' }));
    expect(result.current.items.map((item) => item.id)).toEqual(['new']);
    expect(result.current.after).toBe(null);
  });

  it('deduplicates page boundaries, stops repeated cursors, and preserves media on page failure', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce({ items: [{ id: 'a' }], after: 'p2' })
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValueOnce({ items: [{ id: 'a' }, { id: 'b' }], after: 'p2' });
    const { result } = renderHook(() => useMediaListing(fetchPage));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => result.current.loadMore());
    expect(result.current.items).toEqual([{ id: 'a' }]);
    expect(result.current.loadMoreError).toBe('Connection lost');
    await act(async () => result.current.loadMore());
    expect(result.current.items.map((item) => item.id)).toEqual(['a', 'b']);
    expect(result.current.after).toBe(null);
  });
});
