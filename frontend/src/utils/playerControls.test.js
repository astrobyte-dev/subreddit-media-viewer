import { expect, it, vi } from 'vitest';
import { createPlayerControls } from './playerControls';

it('controls the current media element and reports mute changes', async () => {
  const video = { paused: true, muted: true, play: vi.fn().mockResolvedValue(), pause: vi.fn() };
  const onMutedChange = vi.fn();
  const setReloadNonce = vi.fn();
  const requestFullscreen = vi.fn().mockRejectedValue(new Error('Unavailable'));
  const controls = createPlayerControls({ videoRef: { current: video }, wrapperRef: { current: { requestFullscreen } }, playbackRef: { current: { onMutedChange } }, setReloadNonce });
  controls.togglePlay();
  expect(video.play).toHaveBeenCalledOnce();
  video.paused = false;
  controls.togglePlay();
  expect(video.pause).toHaveBeenCalledOnce();
  controls.toggleMute();
  expect(onMutedChange).toHaveBeenCalledWith(false);
  controls.retry();
  expect(setReloadNonce.mock.calls[0][0](4)).toBe(5);
  controls.toggleFullscreen();
  await Promise.resolve();
  expect(requestFullscreen).toHaveBeenCalledOnce();
  expect(controls.getVideoElement()).toBe(video);
});
