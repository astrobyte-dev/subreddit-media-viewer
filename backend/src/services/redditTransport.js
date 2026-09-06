import { RedditError, redditResponseError } from './redditErrors.js';

export function createRedditTransport({ fetchImpl, now, timeoutMs }) {
  let limitedUntil = 0;
  let rate = {};
  function updateRate(response) {
    const number = name => {
      const value = response.headers.get(name);
      return value !== null && Number.isFinite(Number(value)) ? Number(value) : null;
    };
    const remaining = number('x-ratelimit-remaining');
    const reset = number('x-ratelimit-reset');
    if (remaining !== null) rate = { remaining, used: number('x-ratelimit-used'), resetAt: now() + (reset || 0) * 1000 };
    const retryHeader = response.headers.get('retry-after');
    const retry = number('retry-after') ?? (retryHeader ? Math.max(0, (Date.parse(retryHeader) - now()) / 1000) : 0);
    if (response.status === 429 || remaining === 0) {
      limitedUntil = Math.max(limitedUntil, now() + Math.max(retry || 0, reset || 0, retry > 0 || reset > 0 ? 1 : 60) * 1000);
    }
  }
  async function json(url, options, phase) {
    options.signal?.throwIfAborted();
    if (now() < limitedUntil) throw new RedditError('REDDIT_RATE_LIMITED', { retryAfter: Math.ceil((limitedUntil - now()) / 1000), phase });
    const signal = AbortSignal.any([...(options.signal ? [options.signal] : []), AbortSignal.timeout(timeoutMs)]);
    try {
      const response = await fetchImpl(url, { ...options, redirect: 'error', signal });
      updateRate(response);
      const body = await response.text();
      signal.throwIfAborted();
      if (!response.ok) {
        const error = redditResponseError(response, body, phase);
        if (error.status === 429) error.retryAfter = Math.max(1, Math.ceil((limitedUntil - now()) / 1000));
        throw error;
      }
      try { return JSON.parse(body); } catch { throw new RedditError('REDDIT_MALFORMED', { phase }); }
    } catch (error) {
      if (options.signal?.aborted) throw options.signal.reason;
      if (signal.aborted || error.name === 'TimeoutError') throw new RedditError('REDDIT_TIMEOUT', { phase });
      if (error instanceof RedditError) throw error;
      throw new RedditError('REDDIT_UPSTREAM', { phase });
    }
  }
  return { json, rateLimit: () => ({ ...rate }) };
}
