import { RedditError } from './redditErrors.js';
import { shareRedditRequest } from './redditPending.js';

export const REDDIT_TOKEN_URL = 'https://www.reddit.com/api/v1/access_token';
export function redditConfig(env = process.env) {
  return { clientId: env.REDDIT_CLIENT_ID, clientSecret: env.REDDIT_CLIENT_SECRET,
    refreshToken: env.REDDIT_REFRESH_TOKEN, userAgent: env.REDDIT_USER_AGENT };
}

export function validateRedditConfig(config, requireRefresh = true) {
  if (!config.clientId || !config.clientSecret || (requireRefresh && !config.refreshToken) || /YOUR_REDDIT_USERNAME/i.test(config.userAgent || '')
      || !/^[a-z0-9_-]+:[a-z0-9._-]*nightfeed[a-z0-9._-]*:v[\w.-]+ \(by \/u\/[a-z0-9_-]{3,30}\)$/i.test(config.userAgent || '')) {
    throw new RedditError('REDDIT_NOT_CONFIGURED');
  }
}

export async function requestRedditToken(config, form, transport, signal) {
  const payload = await transport.json(REDDIT_TOKEN_URL, {
    method: 'POST', signal,
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': config.userAgent, Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}` },
    body: new URLSearchParams(form).toString()
  }, 'token');
  if (payload?.error) throw new RedditError(payload.error === 'invalid_grant' ? 'REDDIT_AUTH_EXPIRED' : 'REDDIT_CREDENTIALS_REJECTED');
  if (typeof payload?.access_token !== 'string' || !payload.access_token || /\s/.test(payload.access_token)
      || payload.token_type?.toLowerCase() !== 'bearer' || !Number.isFinite(payload.expires_in) || payload.expires_in <= 0) {
    throw new RedditError('REDDIT_MALFORMED', { phase: 'token' });
  }
  const scopes = new Set(String(payload.scope || '').split(/\s+/));
  if (!scopes.has('*') && (!scopes.has('read') || !scopes.has('history'))) throw new RedditError('REDDIT_APP_FORBIDDEN', { phase: 'scope' });
  return payload;
}

export function createRedditAuth(config, transport, now) {
  let token;
  let expiresAt = 0;
  let failure;
  let retryAt = 0;
  const pending = new Map();
  function rejectToken(error) {
    token = undefined;
    failure = error;
    retryAt = now() + 60000;
  }
  async function getToken(signal) {
    validateRedditConfig(config);
    signal?.throwIfAborted();
    if (failure && now() < retryAt) throw failure;
    if (token && now() < expiresAt) return token;
    return shareRedditRequest(pending, 'token', async sharedSignal => {
      try {
        const payload = await requestRedditToken(config, { grant_type: 'refresh_token', refresh_token: config.refreshToken }, transport, sharedSignal);
        sharedSignal.throwIfAborted();
        token = payload.access_token;
        expiresAt = now() + Math.max(0, payload.expires_in - Math.min(30, payload.expires_in / 10)) * 1000;
        failure = undefined;
        return token;
      } catch (error) {
        if ([401, 403].includes(error.status)) rejectToken(error);
        throw error;
      }
    }, signal);
  }
  return { getToken, rejectToken };
}
