import { describe, it, expect } from 'vitest';
import { isFeedRenderable } from '@/utils/media';

describe('isFeedRenderable', () => {
  it('accepts native video items', () => {
    expect(
      isFeedRenderable({ type: 'video', videoUrl: 'https://v.redd.it/x/fallback.mp4' })
    ).toBe(true);
  });

  it('accepts image items', () => {
    expect(isFeedRenderable({ type: 'image', mediaUrl: 'https://i.redd.it/x.jpg' })).toBe(true);
  });

  it('accepts RedGIFs embeds, which play through the stream proxy', () => {
    expect(
      isFeedRenderable({
        type: 'video',
        externalVideoProvider: 'RedGIFs',
        externalVideoId: 'clipid',
        externalVideoEmbedUrl: 'https://www.redgifs.com/ifr/clipid'
      })
    ).toBe(true);
  });

  it('rejects non-RedGIFs embeds', () => {
    expect(
      isFeedRenderable({
        type: 'video',
        externalVideoProvider: 'YouTube',
        externalVideoId: 'ytid',
        externalVideoEmbedUrl: 'https://www.youtube.com/embed/ytid'
      })
    ).toBe(false);
  });

  it('rejects audio items', () => {
    expect(isFeedRenderable({ type: 'audio', mediaUrl: 'https://x.test/a.mp3' })).toBe(false);
  });

  it('rejects items with nothing to show', () => {
    expect(isFeedRenderable({ type: 'image', mediaUrl: null })).toBe(false);
    expect(isFeedRenderable(null)).toBe(false);
  });
});
