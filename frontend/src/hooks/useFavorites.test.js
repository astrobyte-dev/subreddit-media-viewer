import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { useFavorites } from './useFavorites';
beforeEach(() => localStorage.clear());
it('preserves media in a favorite so it can reopen after leaving the feed', () => {
  const { result } = renderHook(() => useFavorites());
  act(() => result.current.toggle({ id: 'a', type: 'video', videoUrl: 'https://example.test/video.mp4', videoHlsUrl: 'https://example.test/video.m3u8' }));
  expect(result.current.favorites[0].videoUrl).toContain('video.mp4');
  expect(result.current.favorites[0].videoHlsUrl).toContain('video.m3u8');
});
it('ignores malformed favorites without crashing the app', () => {
  localStorage.setItem('subreddit-media-viewer:favorites', '{}');
  const { result } = renderHook(() => useFavorites());
  expect(result.current.isFavorited('a')).toBe(false);
});
