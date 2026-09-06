import { fetchUpstream } from '../utils/upstream.js';
import { sanitizeLimit } from '../utils/normalizePost.js';
const DEFAULT_GRAPH_BASE_URL = 'https://graph.facebook.com/v23.0';

function buildInstagramDiscoveryUrl({ appUserId, username, accessToken, after, limit }) {
  const baseUrl = process.env.INSTAGRAM_GRAPH_BASE_URL || DEFAULT_GRAPH_BASE_URL;
  const url = new URL(`/${appUserId}`, baseUrl);

  const afterSegment = after ? `.after(${after})` : '';
  const mediaSelection = `media.limit(${limit})${afterSegment}{id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}}`;
  const fields = `business_discovery.username(${username}){username,${mediaSelection}}`;

  url.searchParams.set('fields', fields);
  url.searchParams.set('access_token', accessToken);
  return url.toString();
}

async function fetchJson(url, options = {}) {
  const response = await fetchUpstream(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': process.env.REDDIT_USER_AGENT || 'SubredditMediaViewer/1.0',
      ...(options.headers || {})
    },
    method: options.method || 'GET',
    body: options.body
  });

  if (!response.ok) {
    const error = new Error(`Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function fetchInstagramBusinessDiscovery({ username, after, limit }) {
  const appUserId = process.env.INSTAGRAM_APP_USER_ID;
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;

  if (!appUserId || !accessToken) {
    const error = new Error('Instagram API is not configured');
    error.status = 500;
    throw error;
  }

  const safeUsername = (username || '').trim().toLowerCase();
  if (!/^[a-z0-9._]+$/.test(safeUsername)) {
    const error = new Error('Invalid Instagram username');
    error.status = 400;
    throw error;
  }

  const safeLimit = sanitizeLimit(limit);
  const url = buildInstagramDiscoveryUrl({
    appUserId,
    username: safeUsername,
    accessToken,
    after,
    limit: safeLimit
  });

  return fetchJson(url);
}
