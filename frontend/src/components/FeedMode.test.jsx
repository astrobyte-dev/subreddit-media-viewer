import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import FeedMode from '@/components/FeedMode';

function imageItems(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `img_${i}`,
    type: 'image',
    mediaUrl: `https://example.test/${i}.jpg`
  }));
}

function getContainer(view) {
  return view.getByRole('region', { name: 'Feed mode' });
}

function scrollToIndex(container, index, viewportHeight = 700) {
  Object.defineProperty(container, 'clientHeight', {
    configurable: true,
    value: viewportHeight
  });
  Object.defineProperty(container, 'scrollTop', {
    configurable: true,
    writable: true,
    value: index * viewportHeight
  });
  fireEvent.scroll(container);
}

describe('FeedMode windowing', () => {
  it('keeps one slot per item so scroll geometry is unchanged', () => {
    const view = render(<FeedMode items={imageItems(8)} />);
    expect(getContainer(view).children.length).toBe(8);
  });

  it('mounts media only for the active item and its neighbours', () => {
    const view = render(<FeedMode items={imageItems(8)} />);
    // Active index 0 on entry: items 0 and 1 are real, the rest placeholders.
    expect(view.container.querySelectorAll('img').length).toBe(2);
  });

  it('moves the window as the user scrolls', () => {
    const view = render(<FeedMode items={imageItems(8)} />);
    const container = getContainer(view);

    scrollToIndex(container, 4);
    const imgs = [...view.container.querySelectorAll('img')];
    expect(imgs.map((el) => el.getAttribute('src'))).toEqual([
      'https://example.test/3.jpg',
      'https://example.test/4.jpg',
      'https://example.test/5.jpg'
    ]);
  });

  it('clips the window at the end of the list', () => {
    const view = render(<FeedMode items={imageItems(8)} />);
    const container = getContainer(view);

    scrollToIndex(container, 7);
    expect(view.container.querySelectorAll('img').length).toBe(2);
  });

  it('renders nothing special for an empty list', () => {
    const view = render(<FeedMode items={[]} />);
    expect(getContainer(view).children.length).toBe(0);
  });

  it('excludes unplayable items so every slot can render', () => {
    const items = [
      ...imageItems(2),
      { id: 'aud_0', type: 'audio', mediaUrl: 'https://example.test/a.mp3' },
      {
        id: 'yt_0',
        type: 'video',
        externalVideoProvider: 'YouTube',
        externalVideoId: 'ytid',
        externalVideoEmbedUrl: 'https://www.youtube.com/embed/ytid'
      }
    ];
    const view = render(<FeedMode items={items} />);
    expect(getContainer(view).children.length).toBe(2);
    expect(view.container.querySelectorAll('img').length).toBe(2);
  });
});
