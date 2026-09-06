import { act, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import CommentsPanel from './CommentsPanel';
import { fetchRedditComments } from '../utils/api';
vi.mock('../utils/api', () => ({ fetchRedditComments: vi.fn() }));
it('does not show comments from a previous post when its request finishes late', async () => {
  let finish;
  fetchRedditComments.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ comments: [{ id: 'new', author: 'reader', body: 'Current comment' }] });
  const { rerender } = render(<CommentsPanel permalink="/old" />);
  rerender(<CommentsPanel permalink="/new" />);
  await waitFor(() => expect(screen.getByText('Current comment')).toBeVisible());
  await act(async () => finish({ comments: [{ id: 'old', body: 'Stale comment' }] }));
  expect(screen.queryByText('Stale comment')).toBe(null);
});

it('aborts on post switch and closing and allows reopening/retry', async () => {
  fetchRedditComments.mockReset();
  fetchRedditComments.mockRejectedValueOnce(new Error('Reddit is unavailable'))
    .mockResolvedValue({ comments: [] });
  const { rerender, unmount } = render(<CommentsPanel permalink="/first" />);
  await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
  const firstSignal = fetchRedditComments.mock.calls[0][0].signal;
  await act(async () => screen.getByRole('button', { name: 'Retry comments' }).click());
  expect(firstSignal.aborted).toBe(true);
  const secondSignal = fetchRedditComments.mock.calls[1][0].signal;
  rerender(<CommentsPanel permalink="/second" />);
  expect(secondSignal.aborted).toBe(true);
  const lastSignal = fetchRedditComments.mock.calls.at(-1)[0].signal;
  unmount();
  expect(lastSignal.aborted).toBe(true);
});
