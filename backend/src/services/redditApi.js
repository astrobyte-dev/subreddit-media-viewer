import { createRedditAuth, redditConfig } from './redditAuth.js';
import { RedditError } from './redditErrors.js';
import { createRedditTransport } from './redditTransport.js';
import { shareRedditRequest } from './redditPending.js';

export const REDDIT_API_BASE = 'https://oauth.reddit.com';

export function createRedditApi({ config = redditConfig(), fetchImpl = (...args) => fetch(...args), now = Date.now, timeoutMs = 15000 } = {}) {
  const transport = createRedditTransport({ fetchImpl, now, timeoutMs });
  const auth = createRedditAuth(config, transport, now);
  const pending = new Map();
  async function get(path, params = {}, { signal } = {}) {
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) throw new RedditError('REDDIT_INVALID_PATH');
    const url = new URL(path, REDDIT_API_BASE);
    if (url.origin !== REDDIT_API_BASE) throw new RedditError('REDDIT_INVALID_PATH');
    url.searchParams.set('raw_json', '1');
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    url.searchParams.sort();
    return shareRedditRequest(pending, url.href, async sharedSignal => {
      const token = await auth.getToken(sharedSignal);
      try {
        return await transport.json(url, { signal: sharedSignal, headers: {
          Accept: 'application/json', 'User-Agent': config.userAgent, Authorization: `Bearer ${token}`
        } }, 'api');
      } catch (error) {
        if (error.status === 401) auth.rejectToken(error);
        throw error;
      }
    }, signal);
  }
  return { get, rateLimit: transport.rateLimit };
}

let singleton;
let currentConfig;
export function getRedditApi() {
  const config = redditConfig();
  const key = JSON.stringify(config);
  if (!singleton || currentConfig !== key) {
    currentConfig = key;
    singleton = createRedditApi({ config });
  }
  return singleton;
}
