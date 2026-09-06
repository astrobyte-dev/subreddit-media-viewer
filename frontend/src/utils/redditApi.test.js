import { afterEach, expect, it, vi } from 'vitest';
import { fetchRedditComments, fetchRedditUserMedia, searchSubreddits, fetchRelatedSubreddits } from './api';

afterEach(() => vi.unstubAllGlobals());
it('cancels comments, does not cache aborted responses, and caches successful reopening', async () => {
  let release;
  const mocked = vi.fn().mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
    .mockResolvedValue(Response.json({ comments: [{ id: 'current' }] }));
  vi.stubGlobal('fetch', mocked);
  const controller = new AbortController();
  const pending = fetchRedditComments({ permalink: '/r/pics/comments/cancel/', signal: controller.signal });
  controller.abort();
  release(Response.json({ comments: [{ id: 'stale' }] }));
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(mocked.mock.calls[0][1].signal).toBe(controller.signal);
  const fresh = await fetchRedditComments({ permalink: '/r/pics/comments/cancel/' });
  expect(fresh.comments[0].id).toBe('current');
  await fetchRedditComments({ permalink: '/r/pics/comments/cancel/' });
  expect(mocked).toHaveBeenCalledTimes(2);
});

it('keeps sort/depth in comment cache identity and permits retry after an error', async () => {
  const mocked = vi.fn().mockResolvedValueOnce(Response.json({ error: 'Reddit unavailable', code: 'REDDIT_FORBIDDEN' }, { status: 403 }))
    .mockImplementation(async () => Response.json({ comments: [] }));
  vi.stubGlobal('fetch', mocked);
  await expect(fetchRedditComments({ permalink: '/r/pics/comments/retry/' })).rejects.toMatchObject({ code: 'REDDIT_FORBIDDEN', status: 403 });
  await fetchRedditComments({ permalink: '/r/pics/comments/retry/' });
  await fetchRedditComments({ permalink: '/r/pics/comments/retry/', sort: 'new', depth: 3 });
  const url = new URL(mocked.mock.calls[2][0]);
  expect(url.searchParams.get('sort')).toBe('new');
  expect(url.searchParams.get('depth')).toBe('3');
});

it('preserves user time ranges and signals on discovery without auth headers', async () => {
  const mocked = vi.fn().mockImplementation(async () => Response.json({ items: [] }));
  vi.stubGlobal('fetch', mocked);
  const signal = new AbortController().signal;
  await fetchRedditUserMedia({ username: 'test', sort: 'top', timeRange: 'week', signal });
  expect(new URL(mocked.mock.calls[0][0]).searchParams.get('timeRange')).toBe('week');
  await searchSubreddits({ query: 'pics', signal });
  await fetchRelatedSubreddits('pics', { signal });
  for (const [, options] of mocked.mock.calls) {
    expect(options.signal).toBe(signal);
    expect(options.headers).toBeUndefined();
  }
});
