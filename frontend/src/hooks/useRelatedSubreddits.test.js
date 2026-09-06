import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useRelatedSubreddits } from './useRelatedSubreddits';
import { fetchRelatedSubreddits } from '../utils/api';
vi.mock('../utils/api', () => ({ fetchRelatedSubreddits: vi.fn() }));

it('keeps errors visible and cancels obsolete related discovery', async () => {
  fetchRelatedSubreddits.mockRejectedValue(new Error('Reddit denied access.'));
  const { result, unmount } = renderHook(() => useRelatedSubreddits('test_community'));
  await waitFor(() => expect(result.current.error).toBe('Reddit denied access.'));
  const signal = fetchRelatedSubreddits.mock.calls[0][1].signal;
  unmount();
  expect(signal.aborted).toBe(true);
});
