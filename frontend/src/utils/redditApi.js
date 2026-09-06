const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || window.location.origin;
const commentsCache = new Map();

async function redditJson(url, signal) {
  signal?.throwIfAborted();
  const response = await fetch(url.toString(), { signal });
  const payload = await response.json();
  signal?.throwIfAborted();
  if (!response.ok) throw Object.assign(new Error(payload.error || 'Unable to load Reddit.'), {
    status: response.status, code: payload.code, retryAfter: payload.retryAfter
  });
  return payload;
}

export async function fetchRedditComments({ permalink, limit = 12, sort = 'top', depth = 2, signal }) {
  signal?.throwIfAborted();
  const key = `${permalink}|${limit}|${sort}|${depth}`;
  const cached = commentsCache.get(key);
  if (cached?.expiresAt > Date.now()) return cached.value;
  commentsCache.delete(key);
  const url = new URL('/api/reddit/comments', API_BASE_URL);
  for (const [name, value] of Object.entries({ permalink, limit, sort, depth })) url.searchParams.set(name, value);
  const payload = await redditJson(url, signal);
  if (commentsCache.size >= 100) commentsCache.delete(commentsCache.keys().next().value);
  commentsCache.set(key, { value: payload, expiresAt: Date.now() + 5 * 60 * 1000 });
  return payload;
}

export async function fetchSubredditMedia({
  signal,
  subreddit,
  sort,
  after,
  includeNsfw,
  limit = 40,
  timeRange = 'all',
  keyword = '',
  includeTerms = '',
  excludeTerms = '',
  flair = '',
  minScore = 0,
  onlyRedditHosted = false,
  searchScope = 'title'
}) {
  const url = new URL(`/api/subreddit/${encodeURIComponent(subreddit)}`, API_BASE_URL);
  url.searchParams.set('sort', sort);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('includeNsfw', String(includeNsfw));
  url.searchParams.set('timeRange', timeRange);
  url.searchParams.set('minScore', String(minScore));
  url.searchParams.set('onlyRedditHosted', String(onlyRedditHosted));
  url.searchParams.set('searchScope', searchScope);
  if (keyword) url.searchParams.set('keyword', keyword);
  if (includeTerms) url.searchParams.set('includeTerms', includeTerms);
  if (excludeTerms) url.searchParams.set('excludeTerms', excludeTerms);
  if (flair) url.searchParams.set('flair', flair);
  if (after) url.searchParams.set('after', after);

  return redditJson(url, signal);
}

export async function fetchRelatedSubreddits(subreddit, { signal } = {}) {
  if (!subreddit) return { items: [] };
  const url = new URL(`/api/reddit/related/${encodeURIComponent(subreddit)}`, API_BASE_URL);
  return redditJson(url, signal);
}

export async function searchSubreddits({ signal, query, includeNsfw = true, limit = 12 } = {}) {
  if (!query || query.trim().length < 2) return { items: [] };
  const url = new URL('/api/reddit/search-subreddits', API_BASE_URL);
  url.searchParams.set('q', query.trim());
  url.searchParams.set('nsfw', includeNsfw ? '1' : '0');
  url.searchParams.set('limit', String(limit));
  return redditJson(url, signal);
}

export async function fetchRedditUserMedia({ signal, username, sort = 'new', timeRange = 'all', after, includeNsfw, limit = 40 }) {
  const url = new URL(`/api/user/${encodeURIComponent(username)}`, API_BASE_URL);
  url.searchParams.set('sort', sort);
  url.searchParams.set('timeRange', timeRange);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('includeNsfw', String(includeNsfw));
  if (after) url.searchParams.set('after', after);

  return redditJson(url, signal);
}
