import { expect, it, vi } from 'vitest';
import { attachPlaybackSource } from './playbackSource';
import { loadHls } from './videoLoaders';
vi.mock('./videoLoaders', () => ({ loadHls: vi.fn() }));
function context() {
  return { video: { canPlayType: () => '', load: vi.fn() }, mp4Url: 'clip.mp4', hlsUrl: 'clip.m3u8', hlsRef: {}, dashPlayerRef: {}, isCancelled: () => false, updateDiagnostics: vi.fn(), onLoadAttempt: vi.fn(), tryAutoplay: vi.fn() };
}
it('falls back to MP4 if the HLS engine cannot load', async () => {
  loadHls.mockResolvedValueOnce(null);
  const ctx = context();
  await attachPlaybackSource(ctx);
  expect(ctx.video.src).toBe('clip.mp4');
  expect(ctx.tryAutoplay).toHaveBeenCalledOnce();
});
it('does not attach a player after an obsolete engine import resolves', async () => {
  loadHls.mockResolvedValueOnce(null);
  const ctx = { ...context(), isCancelled: () => true };
  await attachPlaybackSource(ctx);
  expect(ctx.video.load).not.toHaveBeenCalled();
});
it('uses native HLS when available', async () => {
  const ctx = context();
  ctx.video.canPlayType = () => 'probably';
  await attachPlaybackSource(ctx);
  expect(ctx.video.src).toBe('clip.m3u8');
  expect(ctx.onLoadAttempt).toHaveBeenCalledOnce();
});
