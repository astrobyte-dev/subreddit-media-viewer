import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createRedditApi } from './redditApi.js';

const config = { clientId: 'test-id', clientSecret: 'test-secret', refreshToken: 'test-refresh', userAgent: 'web:nightfeed:v1.0.0 (by /u/test_owner)' };
const token = () => Response.json({ access_token: 'test-access', token_type: 'bearer', expires_in: 3600, scope: 'read history' });
const listing = () => Response.json({ kind: 'Listing', data: { children: [], after: 't3_next' } });
const pendingFetch = (_url, { signal }) => new Promise((_resolve, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason), { once: true });
});

it('rejects missing configuration and invalid User-Agent before networking', async () => {
  for (const invalid of [{}, { ...config, userAgent: 'SubredditMediaViewer/1.0' }, { ...config, refreshToken: '' }, { ...config, userAgent: 'web:nightfeed:v1.0.0 (by /u/YOUR_REDDIT_USERNAME)' }]) {
    const api = createRedditApi({ config: invalid, fetchImpl: () => assert.fail('network called') });
    await assert.rejects(api.get('/r/pics/hot'), { code: 'REDDIT_NOT_CONFIGURED' });
  }
});

it('uses a conservative cooldown when 429 omits all timing headers', async () => {
  const api = createRedditApi({ config, fetchImpl: async url => String(url).includes('/access_token') ? token() : Response.json({}, { status: 429 }) });
  await assert.rejects(api.get('/r/pics/hot'), { code: 'REDDIT_RATE_LIMITED', retryAfter: 60 });
});

it('acquires, reuses and refreshes an expiring token with backend-only credentials', async () => {
  let now = 0;
  const calls = [];
  const api = createRedditApi({ config, now: () => now, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), ...options });
    return String(url).includes('/access_token') ? token() : listing();
  } });
  await api.get('/r/pics/top', { t: 'week', after: 't3_page', limit: 3 });
  await api.get('/r/pics/new');
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, 'https://www.reddit.com/api/v1/access_token');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.Authorization, `Basic ${Buffer.from('test-id:test-secret').toString('base64')}`);
  assert.equal(new URLSearchParams(calls[0].body).get('grant_type'), 'refresh_token');
  assert.equal(new URLSearchParams(calls[0].body).get('refresh_token'), 'test-refresh');
  const url = new URL(calls[1].url);
  assert.equal(url.origin, 'https://oauth.reddit.com');
  assert.equal(url.searchParams.get('after'), 't3_page');
  assert.equal(url.searchParams.get('t'), 'week');
  assert.equal(url.searchParams.get('raw_json'), '1');
  assert.equal(calls[1].headers.Authorization, 'Bearer test-access');
  assert.equal(calls[1].headers['User-Agent'], config.userAgent);
  assert.equal(calls[1].redirect, 'error');
  now = 3590000;
  await api.get('/r/pics/hot');
  assert.equal(calls.filter(c => c.url.includes('/access_token')).length, 2);
});

it('coalesces tokens and identical GETs while keeping caller cancellation independent', async () => {
  let release;
  let tokenCalls = 0;
  let getCalls = 0;
  const api = createRedditApi({ config, fetchImpl: async (url) => {
    if (String(url).includes('/access_token')) { tokenCalls++; return new Promise(resolve => { release = () => resolve(token()); }); }
    getCalls++; return listing();
  } });
  const controller = new AbortController();
  const first = api.get('/r/pics/hot', {}, { signal: controller.signal });
  const second = api.get('/r/pics/hot');
  const third = api.get('/r/pics/new');
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await assert.rejects(first, { name: 'AbortError' });
  release();
  await Promise.all([second, third]);
  assert.equal(tokenCalls, 1);
  assert.equal(getCalls, 2);
});

it('aborts an abandoned token request and permits a fresh acquisition', async () => {
  let aborted = false;
  let calls = 0;
  const api = createRedditApi({ config, fetchImpl: (url, options) => {
    if (++calls === 1) {
      options.signal.addEventListener('abort', () => { aborted = true; });
      return pendingFetch(url, options);
    }
    return Promise.resolve(String(url).includes('/access_token') ? token() : listing());
  } });
  const controller = new AbortController();
  const result = api.get('/r/pics/hot', {}, { signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(aborted, true);
  await api.get('/r/pics/hot');
});

for (const [status, code] of [[401, 'REDDIT_TOKEN_REJECTED'], [403, 'REDDIT_FORBIDDEN'], [404, 'REDDIT_NOT_FOUND'], [429, 'REDDIT_RATE_LIMITED'], [503, 'REDDIT_UPSTREAM']]) {
  it(`classifies API ${status} safely without automatically retrying`, async () => {
    let calls = 0;
    const api = createRedditApi({ config, fetchImpl: async (url) => {
      calls++; return String(url).includes('/access_token') ? token() : Response.json({ secret: 'do-not-leak' }, { status });
    } });
    await assert.rejects(api.get('/r/pics/hot'), error => error.code === code && !JSON.stringify(error).includes('do-not-leak'));
    assert.equal(calls, 2);
  });
}

for (const [body, status, code] of [[{ error: 'invalid_grant' }, 400, 'REDDIT_AUTH_EXPIRED'], [{ error: 'invalid_client' }, 401, 'REDDIT_CREDENTIALS_REJECTED'], [{}, 403, 'REDDIT_APP_FORBIDDEN'], [{ access_token: 'bad' }, 200, 'REDDIT_MALFORMED']]) {
  it(`classifies token failure ${code}`, async () => {
    const api = createRedditApi({ config, fetchImpl: async () => Response.json(body, { status }) });
    await assert.rejects(api.get('/r/pics/hot'), { code });
  });
}

it('classifies HTML network blocks and malformed JSON separately', async () => {
  for (const [body, status, code] of [["You've been blocked by network security.", 403, 'REDDIT_NETWORK_RESTRICTED'], ['not json', 200, 'REDDIT_MALFORMED']]) {
    const api = createRedditApi({ config, fetchImpl: async url => String(url).includes('/access_token') ? token() : new Response(body, { status, headers: { 'content-type': 'text/html' } }) });
    await assert.rejects(api.get('/r/pics/hot'), { code });
  }
});

it('honors rate-limit reset and Retry-After without further network calls', async () => {
  let now = 0;
  let calls = 0;
  const api = createRedditApi({ config, now: () => now, fetchImpl: async url => {
    calls++;
    return String(url).includes('/access_token') ? token() : Response.json({}, { status: 429, headers: { 'retry-after': '20', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '30', 'x-ratelimit-used': '100' } });
  } });
  await assert.rejects(api.get('/r/pics/hot'), { code: 'REDDIT_RATE_LIMITED', retryAfter: 30 });
  await assert.rejects(api.get('/r/pics/new'), { code: 'REDDIT_RATE_LIMITED' });
  assert.equal(calls, 2);
  assert.equal(api.rateLimit().remaining, 0);
  now = 31000;
  await assert.rejects(api.get('/r/pics/new'), { code: 'REDDIT_RATE_LIMITED' });
  assert.equal(calls, 3);
});

it('bounds token and body waits and preserves an already aborted signal', async () => {
  const timer = setTimeout(() => {}, 1000);
  try {
    const api = createRedditApi({ config, timeoutMs: 10, fetchImpl: pendingFetch });
    await assert.rejects(api.get('/r/pics/hot'), { code: 'REDDIT_TIMEOUT' });
    await assert.rejects(api.get('/r/pics/hot', {}, { signal: AbortSignal.abort() }), { name: 'AbortError' });
    const bodyApi = createRedditApi({ config, timeoutMs: 10, fetchImpl: async (_url, { signal }) => ({
      status: 200, ok: true, headers: new Headers(), text: () => pendingFetch('', { signal })
    }) });
    await assert.rejects(bodyApi.get('/r/pics/hot'), { code: 'REDDIT_TIMEOUT' });
  } finally { clearTimeout(timer); }
});

it('never allows bearer credentials to reach arbitrary hosts', async () => {
  const api = createRedditApi({ config, fetchImpl: () => assert.fail('network called') });
  for (const path of ['https://evil.test/', '//evil.test/', '/\\evil.test/']) {
    await assert.rejects(api.get(path), { code: 'REDDIT_INVALID_PATH' });
  }
});

it('pauses after a successful response exhausts the quota and after token rejection', async () => {
  for (const status of [200, 401]) {
    let calls = 0;
    const api = createRedditApi({ config, fetchImpl: async url => {
      calls++;
      return String(url).includes('/access_token') ? token() : Response.json({}, { status, headers: status === 200 ? { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '20' } : {} });
    } });
    await api.get('/r/pics/hot').catch(() => {});
    await assert.rejects(api.get('/r/pics/new'), { code: status === 200 ? 'REDDIT_RATE_LIMITED' : 'REDDIT_TOKEN_REJECTED' });
    assert.equal(calls, 2);
  }
});

it('classifies API network failure, API timeout and in-flight API cancellation', async () => {
  const timer = setTimeout(() => {}, 1000);
  try {
    for (const mode of ['network', 'timeout', 'abort']) {
      const controller = new AbortController();
      const api = createRedditApi({ config, timeoutMs: 10, fetchImpl: async (url, options) => {
        if (String(url).includes('/access_token')) return token();
        if (mode === 'network') throw new TypeError('private diagnostic');
        if (mode === 'abort') setImmediate(() => controller.abort());
        return pendingFetch(url, options);
      } });
      await assert.rejects(api.get('/r/pics/hot', {}, { signal: controller.signal }), mode === 'abort' ? { name: 'AbortError' } : { code: mode === 'timeout' ? 'REDDIT_TIMEOUT' : 'REDDIT_UPSTREAM' });
    }
  } finally { clearTimeout(timer); }
});
