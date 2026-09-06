const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || window.location.origin;
export { fetchSubredditMedia, fetchRedditComments, fetchRelatedSubreddits, searchSubreddits, fetchRedditUserMedia } from './redditApi';

export async function fetchRedgifsMedia(id) {
  const url = new URL(`/api/external/redgifs/${encodeURIComponent(id)}`, API_BASE_URL);
  const response = await fetch(url.toString());
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Failed to fetch RedGIFs media');
  }
  return response.json();
}

export async function fetchCoomerMedia({ signal, query = '', after = null, type = 'video', sort = 'newest', limit = 36 } = {}) {
  const url = new URL('/api/coomer/search', API_BASE_URL);
  url.searchParams.set('q', query);
  if (after) url.searchParams.set('after', after);
  if (type) url.searchParams.set('type', type);
  if (sort) url.searchParams.set('sort', sort);
  url.searchParams.set('limit', String(limit));
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Failed to fetch Coomer');
  }
  return response.json();
}

export async function fetchYouTubeMedia({ signal, query = '', pageToken = null, order = 'relevance', limit = 25 } = {}) {
  const url = new URL('/api/youtube/search', API_BASE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('order', order);
  url.searchParams.set('limit', String(limit));
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Failed to fetch YouTube');
  }
  return response.json();
}

export async function fetchEpornerMedia({ signal, query = 'all', page = 1, order = 'most-popular', perPage = 30, include = [], exclude = [], performers = [] } = {}) {
  const url = new URL('/api/eporner/search', API_BASE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('order', order);
  url.searchParams.set('per_page', String(perPage));
  if (include.length) url.searchParams.set('include', include.join(','));
  if (exclude.length) url.searchParams.set('exclude', exclude.join(','));
  if (performers.length) url.searchParams.set('performers', performers.join(','));
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Failed to fetch Eporner');
  }
  return response.json();
}

export function getRedgifsStreamUrl(id) {
  if (!id) return null;
  const url = new URL(`/api/external/redgifs/${encodeURIComponent(id)}/stream`, API_BASE_URL);
  return url.toString();
}
