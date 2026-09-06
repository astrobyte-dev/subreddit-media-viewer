import { afterEach, beforeEach, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import http from 'node:http';

let calls;
let response;
let originalEnv;
beforeEach(() => {
  originalEnv = { ...process.env };
  Object.assign(process.env, { REDDIT_CLIENT_ID: `test-${Math.random()}`, REDDIT_CLIENT_SECRET: 'route-secret', REDDIT_REFRESH_TOKEN: 'route-refresh', REDDIT_USER_AGENT: 'web:nightfeed:v1.0.0 (by /u/test_owner)' });
  calls = [];
  response = { kind: 'Listing', data: { children: [], after: 't3_next' } };
  mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url: new URL(url), options });
    if (String(url).includes('/access_token')) return Response.json({ access_token: 'route-token', token_type: 'bearer', expires_in: 3600, scope: 'read history' });
    return typeof response === 'function' ? response() : Response.json(response);
  });
});
afterEach(() => { process.env = originalEnv; mock.restoreAll(); });

it('routes Hot, New, Top, pagination, scoped keyword search and NSFW through OAuth', async () => {
  for (const sort of ['hot', 'new', 'top']) {
    const result = await request(app).get('/api/subreddit/pics').query({ sort, timeRange: 'week', after: 't3_previous', limit: 3, includeNsfw: true });
    assert.equal(result.status, 200);
    assert.equal(result.body.after, 't3_next');
    const { url, options } = calls.at(-1);
    assert.equal(url.hostname, 'oauth.reddit.com');
    assert.equal(url.pathname, `/r/pics/${sort}`);
    assert.equal(url.searchParams.get('after'), 't3_previous');
    assert.equal(options.headers.Authorization, 'Bearer route-token');
    if (sort === 'top') assert.equal(url.searchParams.get('t'), 'week');
  }
  const result = await request(app).get('/api/subreddit/pics').query({ keyword: 'landscape', searchScope: 'post', includeNsfw: true, sort: 'hot', timeRange: 'month' });
  assert.equal(result.status, 200);
  const url = calls.at(-1).url;
  assert.equal(url.pathname, '/r/pics/search');
  assert.equal(url.searchParams.get('q'), 'landscape');
  assert.equal(url.searchParams.get('restrict_sr'), 'on');
  assert.equal(url.searchParams.get('include_over_18'), 'on');
  assert.equal(url.searchParams.get('t'), 'month');
});

it('uses the documented user submissions endpoint and preserves time range', async () => {
  const result = await request(app).get('/api/user/example_user').query({ sort: 'top', timeRange: 'year', after: 't3_previous' });
  assert.equal(result.status, 200);
  const url = calls.at(-1).url;
  assert.equal(url.pathname, '/user/example_user/submitted');
  assert.equal(url.searchParams.get('sort'), 'top');
  assert.equal(url.searchParams.get('t'), 'year');
});

it('migrates community search, new discovery and About/related requests', async () => {
  await request(app).get('/api/reddit/search-subreddits').query({ q: 'pics', nsfw: '0' }).expect(200);
  assert.equal(calls.at(-1).url.pathname, '/subreddits/search');
  assert.equal(calls.at(-1).url.searchParams.get('include_over_18'), 'off');
  await request(app).get('/api/nsfw/new').expect(200);
  assert.equal(calls.at(-1).url.pathname, '/subreddits/new');
  response = () => calls.at(-1).url.pathname.endsWith('/about')
    ? Response.json({ kind: 't5', data: { display_name: 'pics', public_description: 'Photography' } })
    : Response.json({ kind: 'Listing', data: { children: [] } });
  await request(app).get('/api/reddit/related/pics').expect(200);
  assert.ok(calls.some(call => call.url.pathname === '/r/pics/about'));
  assert.ok(calls.every(call => ['www.reddit.com', 'oauth.reddit.com'].includes(call.url.hostname)));
});

it('comments preserve the post identity, defaults, sorting, depth and removed filtering', async () => {
  response = [{ kind: 'Listing', data: { children: [{ kind: 't3', data: { id: 'abc' } }] } }, { kind: 'Listing', data: { children: [
    { kind: 't1', data: { id: 'comment', body: 'Hello &amp; welcome', author: 'reader', replies: { data: { children: [{ kind: 't1', data: { id: 'reply', body: 'Reply' } }] } } } },
    { kind: 't1', data: { id: 'deleted', body: '[removed]' } }
  ] } }];
  const result = await request(app).get('/api/reddit/comments').query({ permalink: 'https://old.reddit.com/r/pics/comments/abc/title/?context=999' });
  assert.equal(result.status, 200);
  assert.equal(result.body.comments[0].body, 'Hello & welcome');
  assert.equal(result.body.count, 1);
  assert.equal(result.body.comments[0].replies[0].depth, 1);
  assert.equal(calls.at(-1).url.pathname, '/r/pics/comments/abc');
  assert.equal(calls.at(-1).url.searchParams.get('sort'), 'top');
  assert.equal(calls.at(-1).url.searchParams.get('depth'), '2');
  assert.equal(calls.at(-1).url.searchParams.has('context'), false);
  await request(app).get('/api/reddit/comments').query({ permalink: '/r/pics/comments/abc/title/', sort: 'new', depth: 3 }).expect(200);
  assert.equal(calls.at(-1).url.searchParams.get('sort'), 'new');
  assert.equal(calls.at(-1).url.searchParams.get('depth'), '3');
});

it('rejects malformed listings and wrong-post comments instead of reporting empty success', async () => {
  response = { unexpected: true };
  await request(app).get('/api/subreddit/pics').expect(502);
  await request(app).get('/api/user/example').expect(502);
  await request(app).get('/api/reddit/search-subreddits?q=pics').expect(502);
  response = [{ kind: 'Listing', data: { children: [{ kind: 't3', data: { id: 'other' } }] } }, { kind: 'Listing', data: { children: [] } }];
  await request(app).get('/api/reddit/comments?permalink=/r/pics/comments/abc/title/').expect(502);
});

it('returns safe configuration and rate-limit diagnostics', async () => {
  response = () => new Response('route-secret route-token route-refresh', { status: 429, headers: { 'retry-after': '15' } });
  const limited = await request(app).get('/api/subreddit/pics');
  assert.equal(limited.status, 429);
  assert.equal(limited.headers['retry-after'], '15');
  assert.equal(limited.body.code, 'REDDIT_RATE_LIMITED');
  delete process.env.REDDIT_REFRESH_TOKEN;
  const missing = await request(app).get('/api/subreddit/pics');
  assert.equal(missing.status, 503);
  assert.equal(missing.body.code, 'REDDIT_NOT_CONFIGURED');
  assert.doesNotMatch(JSON.stringify([missing.body, limited.body]), /route-secret|route-token|route-refresh/);
});

it('cancels Reddit networking when the Nightfeed HTTP caller disconnects', async () => {
  let started;
  let aborted;
  const began = new Promise(resolve => { started = resolve; });
  const stopped = new Promise(resolve => { aborted = resolve; });
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { aborted(); reject(signal.reason); }, { once: true });
    started();
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const caller = http.get(`http://127.0.0.1:${server.address().port}/api/subreddit/pics`);
  caller.on('error', () => {});
  try {
    await began;
    caller.destroy();
    await stopped;
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});
