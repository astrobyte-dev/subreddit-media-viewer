import { beforeEach, expect, it } from 'vitest';
import { getInitialFilters, getInitialSort, getInitialMediaFilter, parseStoredJson } from './browseState';
beforeEach(() => { localStorage.clear(); history.replaceState({}, '', '/'); });
it('discards corrupt persisted collection shapes', () => {
  localStorage.setItem('broken', '{}');
  expect(parseStoredJson('broken', [])).toEqual([]);
});
it('validates URL enums instead of producing an unmatched select', () => {
  history.replaceState({}, '', '/?sort=bad&media=bad');
  expect(getInitialSort()).toBe('hot');
  expect(getInitialMediaFilter()).toBe('videos');
});
it('shared URLs do not inherit hidden restrictions from another session', () => {
  localStorage.setItem('subreddit-media-viewer:last-reddit-filters', JSON.stringify({ keyword: 'stale', onlyRedditHosted: true }));
  history.replaceState({}, '', '/?r=pics&hosted=0');
  expect(getInitialFilters().keyword).toBe('');
  expect(getInitialFilters().onlyRedditHosted).toBe(false);
});
