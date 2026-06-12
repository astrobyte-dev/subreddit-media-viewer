import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import FeedItem from '@/components/FeedItem';

vi.mock('@/components/VideoPlayer', () => ({
  default: (props) => <div data-testid="video-player" data-props={JSON.stringify(props)} />
}));

function playerProps(view) {
  return JSON.parse(view.getByTestId('video-player').dataset.props);
}

describe('FeedItem', () => {
  it('plays RedGIFs embeds through the stream proxy like the lightbox does', () => {
    const view = render(
      <FeedItem
        isActive
        item={{
          id: 'rg1',
          type: 'video',
          thumbnail: 'https://thumb.test/p.png',
          externalVideoProvider: 'RedGIFs',
          externalVideoId: 'clipid',
          externalVideoEmbedUrl: 'https://www.redgifs.com/ifr/clipid',
          externalVideoPosterUrl: 'https://poster.test/p.png'
        }}
      />
    );
    const props = playerProps(view);
    expect(props.mp4Url).toContain('/api/external/redgifs/clipid/stream');
    expect(props.posterUrl).toBe('https://poster.test/p.png');
    expect(props.controls).toBe(false);
    expect(props.autoPlay).toBe(true);
  });

  it('only autoplays the active item', () => {
    const view = render(
      <FeedItem
        isActive={false}
        item={{ id: 'v1', type: 'video', videoUrl: 'https://v.redd.it/x/fallback.mp4' }}
      />
    );
    expect(playerProps(view).autoPlay).toBe(false);
  });
});
