const definitions = {
  REDDIT_NOT_CONFIGURED: [503, 'Reddit access is not configured. Complete the backend Reddit setup.'],
  REDDIT_CREDENTIALS_REJECTED: [401, 'Reddit rejected the application credentials. Check backend setup.'],
  REDDIT_AUTH_EXPIRED: [401, 'Reddit authorization expired or was revoked. Reconnect Reddit.'],
  REDDIT_TOKEN_REJECTED: [401, 'Reddit rejected the access token. Check authorization and retry later.'],
  REDDIT_APP_FORBIDDEN: [403, 'Reddit denied application access. Check Reddit approval.'],
  REDDIT_FORBIDDEN: [403, 'Reddit denied access to this content. Account or application restrictions may apply.'],
  REDDIT_NETWORK_RESTRICTED: [403, 'Reddit network security blocked this request. Check approved access.'],
  REDDIT_NOT_FOUND: [404, 'This Reddit content is unavailable.'],
  REDDIT_RATE_LIMITED: [429, 'Reddit is rate limiting requests. Wait before retrying.'],
  REDDIT_UPSTREAM: [502, 'Unable to reach Reddit. Please retry later.'],
  REDDIT_MALFORMED: [502, 'Reddit returned an unexpected response. Please retry later.'],
  REDDIT_TIMEOUT: [504, 'Reddit took too long to respond. Please retry.'],
  REDDIT_INVALID_PATH: [400, 'Invalid Reddit request.']
};

export class RedditError extends Error {
  constructor(code, details = {}) {
    const [status, message] = definitions[code];
    super(message);
    this.name = 'RedditError';
    this.code = code;
    this.status = status;
    Object.assign(this, details);
  }
}

export function redditResponseError(response, body, phase) {
  const status = response.status;
  let code = 'REDDIT_UPSTREAM';
  if (status === 401) code = phase === 'token' ? 'REDDIT_CREDENTIALS_REJECTED' : 'REDDIT_TOKEN_REJECTED';
  if (status === 403) code = /blocked by network security/i.test(body) ? 'REDDIT_NETWORK_RESTRICTED'
    : phase === 'token' ? 'REDDIT_APP_FORBIDDEN' : 'REDDIT_FORBIDDEN';
  if (status === 404) code = 'REDDIT_NOT_FOUND';
  if (status === 429) code = 'REDDIT_RATE_LIMITED';
  if (phase === 'token') {
    let payload;
    try { payload = JSON.parse(body); } catch { /* Never retain upstream bodies. */ }
    if (payload?.error === 'invalid_grant') code = 'REDDIT_AUTH_EXPIRED';
    if (payload?.error === 'invalid_client') code = 'REDDIT_CREDENTIALS_REJECTED';
  }
  return new RedditError(code, { upstreamStatus: status, phase });
}

export function sendRedditError(error, res) {
  if (!(error instanceof RedditError)) return false;
  if (error.retryAfter) res.setHeader('Retry-After', String(error.retryAfter));
  console.warn('[reddit]', { code: error.code, phase: error.phase, upstreamStatus: error.upstreamStatus, retryAfter: error.retryAfter });
  res.status(error.status).json({ error: error.message, code: error.code, ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}) });
  return true;
}
