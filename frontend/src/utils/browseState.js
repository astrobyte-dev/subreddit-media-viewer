import { getInitialUrlState } from '../hooks/useUrlState';

export const LAST_SUBREDDIT_KEY = 'subreddit-media-viewer:last-subreddit';
export const LAST_REDDIT_FILTERS_KEY = 'subreddit-media-viewer:last-reddit-filters';
export const REDDIT_SAVED_SEARCHES_KEY = 'subreddit-media-viewer:reddit-saved-searches';
export const REDDIT_RECENT_SEARCHES_KEY = 'subreddit-media-viewer:reddit-recent-searches';
export const HIDDEN_SUBREDDITS_KEY = 'subreddit-media-viewer:hidden-subreddits';
export const MEDIA_PAGE_SIZE = 48;

export const DEFAULT_REDDIT_FILTERS = {
  keyword: '',
  includeTerms: '',
  excludeTerms: '',
  timeRange: 'all',
  searchScope: 'title',
  flair: '',
  minScore: 0,
  onlyRedditHosted: false,
  suppressDuplicates: true
};

export function parseStoredJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : fallback;
    if (Array.isArray(fallback)) return Array.isArray(parsed) ? parsed : fallback;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function makeSearchLabel(subreddit, filters) {
  const parts = [subreddit];
  if (filters.keyword) parts.push(filters.keyword);
  if (filters.flair) parts.push(`flair:${filters.flair}`);
  if (filters.minScore) parts.push(`score>=${filters.minScore}`);
  if (filters.onlyRedditHosted) parts.push('hosted');
  return parts.join(' | ');
}

export function getInitialSubreddit() {
  const url = getInitialUrlState();
  if (url.r) return url.r;
  try { return localStorage.getItem(LAST_SUBREDDIT_KEY) || 'nsfw'; } catch { return 'nsfw'; }
}

export function getInitialFilters() {
  const url = getInitialUrlState();
  const stored = url.r || url.u || url.src ? {} : parseStoredJson(LAST_REDDIT_FILTERS_KEY, {});
  const merged = { ...DEFAULT_REDDIT_FILTERS, ...stored };
  if (url.kw !== undefined) merged.keyword = url.kw;
  if (url.inc !== undefined) merged.includeTerms = url.inc;
  if (url.exc !== undefined) merged.excludeTerms = url.exc;
  if (url.t !== undefined) merged.timeRange = url.t;
  if (url.scope !== undefined) merged.searchScope = url.scope;
  if (url.flair !== undefined) merged.flair = url.flair;
  if (url.score !== undefined) merged.minScore = Number(url.score) || 0;
  if (url.hosted !== undefined) merged.onlyRedditHosted = url.hosted === '1';
  if (url.dup === '0') merged.suppressDuplicates = false;
  return merged;
}

export function getInitialSort() {
  const url = getInitialUrlState();
  return ['hot', 'new', 'top'].includes(url.sort) ? url.sort : 'hot';
}

export function getInitialMediaFilter() {
  const url = getInitialUrlState();
  if (['all', 'images', 'videos', 'audio'].includes(url.media)) return url.media;
  try {
    const stored = localStorage.getItem('subreddit-media-viewer:media-filter');
    if (['all', 'images', 'videos', 'audio'].includes(stored)) return stored;
  } catch {}
  return 'videos';
}

export function getInitialOrder() {
  const url = getInitialUrlState();
  return ['source', 'newest', 'oldest', 'score', 'comments', 'balanced', 'longest', 'shortest', 'random'].includes(url.order) ? url.order : 'source';
}

export const VALID_SOURCES = new Set(['reddit', 'eporner', 'youtube', 'coomer']);
export function getInitialSource() {
  const url = getInitialUrlState();
  if (VALID_SOURCES.has(url.src)) return url.src;
  if (url.r || url.u) return 'reddit';
  try {
    const stored = localStorage.getItem('subreddit-media-viewer:source');
    if (VALID_SOURCES.has(stored)) return stored;
  } catch {}
  return 'reddit';
}

export function getInitialEpornerQuery() {
  const url = getInitialUrlState();
  if (url.eq !== undefined) return url.eq;
  try {
    return localStorage.getItem('subreddit-media-viewer:eporner-query') || '';
  } catch {}
  return '';
}
