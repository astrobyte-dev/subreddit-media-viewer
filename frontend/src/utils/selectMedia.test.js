import { describe, it, expect } from 'vitest';
import { filterMedia, orderMedia } from './selectMedia';
import { DEFAULT_ADVANCED } from '../components/AdvancedSearch';
const options = { mediaFilter: 'all', redditFilters: { suppressDuplicates: true }, advanced: DEFAULT_ADVANCED, hiddenAuthors: [], isAuthorHidden: () => false, hiddenSubredditSet: new Set() };
describe('media selection', () => {
  it('preserves upstream hot/top order unless explicitly overridden', () => {
    const items = [{ id: 'hot', createdUtc: 1 }, { id: 'new', createdUtc: 2 }];
    expect(orderMedia(items, 'source')).toEqual(items);
    expect(orderMedia(items, 'newest')[0].id).toBe('new');
  });
  it('does not collapse distinct gallery posts that share a title and author', () => {
    const items = [{ id: '1', type: 'gallery', title: 'Photos', author: 'a' }, { id: '2', type: 'gallery', title: 'Photos', author: 'a' }];
    expect(filterMedia(items, options)).toHaveLength(2);
  });
  it('applies blocked subreddits and the date range control', () => {
    const items = [{ id: '1', subreddit: 'Pics', createdUtc: Date.now() / 1000 }, { id: '2', subreddit: 'other', createdUtc: 1 }];
    expect(filterMedia(items, { ...options, hiddenSubredditSet: new Set(['pics']), advanced: { ...DEFAULT_ADVANCED, dateRange: 'day' } })).toEqual([]);
  });
  it('an explicit advanced media choice takes precedence over the grid choice', () => {
    expect(filterMedia([{ id: '1', type: 'image' }], { ...options, mediaFilter: 'videos', advanced: { ...DEFAULT_ADVANCED, mediaType: 'images' } })).toHaveLength(1);
  });
});
