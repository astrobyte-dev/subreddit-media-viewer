import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import VideoPlayer from './VideoPlayer';
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it('changes sound and active playback without reloading the media source', async () => {
  const { rerender, container } = render(<VideoPlayer mp4Url="https://example.test/video.mp4" preferredMuted autoPlay={false} />);
  await waitFor(() => expect(container.querySelector('video').src).toContain('video.mp4'));
  const loadCount = HTMLMediaElement.prototype.load.mock.calls.length;
  rerender(<VideoPlayer mp4Url="https://example.test/video.mp4" preferredMuted={false} autoPlay />);
  expect(container.querySelector('video').muted).toBe(false);
  expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(loadCount);
});
it('offers a usable retry when video loading fails', async () => {
  const { container } = render(<VideoPlayer mp4Url="https://example.test/broken.mp4" />);
  fireEvent.error(container.querySelector('video'));
  expect(screen.getByRole('button', { name: 'Retry video' })).toBeVisible();
  const count = HTMLMediaElement.prototype.load.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Retry video' }));
  expect(HTMLMediaElement.prototype.load.mock.calls.length).toBeGreaterThan(count);
});

it('loads companion audio for Reddit MP4, but not alongside an HLS audio stream', async () => {
  const audio = ['https://v.redd.it/test/DASH_AUDIO_128.mp4'];
  const { container, rerender } = render(<VideoPlayer mp4Url="https://v.redd.it/test/DASH_720.mp4" sourceKind="reddit" hasAudio companionAudioUrls={audio} />);
  await waitFor(() => expect(container.querySelector('audio')?.src).toContain('DASH_AUDIO'));
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
  rerender(<VideoPlayer mp4Url="https://v.redd.it/test/DASH_720.mp4" hlsUrl="https://v.redd.it/test/HLSPlaylist.m3u8" sourceKind="reddit" hasAudio companionAudioUrls={audio} />);
  await waitFor(() => expect(container.querySelector('video').src).toContain('HLSPlaylist'));
  expect(container.querySelector('audio')?.getAttribute('src')).toBe(null);
});
