import { getRedditApi } from './redditApi.js';
import { RedditError } from './redditErrors.js';
import { redditCommentPath } from '../utils/upstream.js';
import { sanitizeLimit, sanitizeSort } from '../utils/normalizePost.js';
export { fetchInstagramBusinessDiscovery } from './instagramClient.js';

const TIME_RANGES = new Set(['hour', 'day', 'week', 'month', 'year', 'all']);
const time = value => TIME_RANGES.has(value) ? value : 'all';

function listing(payload) {
  if (payload?.kind !== 'Listing' || !Array.isArray(payload?.data?.children)) throw new RedditError('REDDIT_MALFORMED');
  return payload;
}

export async function fetchSubredditListing({ subreddit, sort, after, limit, timeRange, query, includeNsfw = false, signal }) {
  const safeSort = sanitizeSort(sort);
  const search = Boolean(query?.trim());
  const path = `/r/${encodeURIComponent(subreddit)}/${search ? 'search' : safeSort}`;
  return listing(await getRedditApi().get(path, {
    limit: sanitizeLimit(limit), after,
    ...(search ? { q: query.trim(), restrict_sr: 'on', sort: safeSort, include_over_18: includeNsfw ? 'on' : 'off' } : {}),
    ...(safeSort === 'top' || search ? { t: time(timeRange) } : {})
  }, { signal }));
}

export async function fetchUserSubmittedListing({ username, sort, after, limit, timeRange, signal }) {
  const safeSort = sanitizeSort(sort);
  return listing(await getRedditApi().get(`/user/${encodeURIComponent(username)}/submitted`, {
    sort: safeSort, after, limit: sanitizeLimit(limit), ...(safeSort === 'top' ? { t: time(timeRange) } : {})
  }, { signal }));
}

export async function fetchNewSubreddits(limit = 40, { signal } = {}) {
  return listing(await getRedditApi().get('/subreddits/new', { limit: sanitizeLimit(limit) }, { signal }));
}

export async function fetchSubredditSearch({ q, limit = 12, includeNsfw = true, signal }) {
  return listing(await getRedditApi().get('/subreddits/search', {
    q, limit, include_over_18: includeNsfw ? 'on' : 'off'
  }, { signal }));
}

export async function fetchSubredditAbout(subreddit, { signal } = {}) {
  const payload = await getRedditApi().get(`/r/${encodeURIComponent(subreddit)}/about`, {}, { signal });
  if (payload?.kind !== 't5' || !payload?.data?.display_name) throw new RedditError('REDDIT_MALFORMED');
  return payload;
}

export async function fetchComments({ permalink, limit, sort = 'top', depth = 2, signal }) {
  const path = redditCommentPath(permalink).match(/^\/r\/[a-z0-9_]+\/comments\/([a-z0-9]+)/i);
  const payload = await getRedditApi().get(path[0], {
    limit, sort: ['confidence', 'top', 'new', 'controversial', 'old', 'qa'].includes(sort) ? sort : 'top',
    depth: Math.min(8, Math.max(1, Number.parseInt(depth, 10) || 2))
  }, { signal });
  if (!Array.isArray(payload) || listing(payload[0]).data.children[0]?.data?.id !== path[1]
      || !listing(payload[1])) throw new RedditError('REDDIT_MALFORMED');
  return payload;
}
