import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';

let originalEnv;
beforeEach(() => {
  originalEnv = { ...process.env };
  Object.assign(process.env, { REDDIT_CLIENT_ID: `privacy-${Math.random()}`, REDDIT_CLIENT_SECRET: 'test-secret', REDDIT_REFRESH_TOKEN: 'test-refresh', REDDIT_USER_AGENT: 'web:nightfeed:v1.0.0 (by /u/test_owner)' });
});
afterEach(() => { process.env = originalEnv; mock.restoreAll(); });
const token = () => Response.json({ access_token: 'test-access', token_type: 'bearer', expires_in: 3600, scope: 'read history' });
describe('upstream boundaries', () => {
  it('rejects arbitrary comment destinations before fetching', async () => {
    const fetch = mock.method(globalThis, 'fetch', async () => new Response('[]'));
    for (const permalink of ['http://127.0.0.1:3001/api/health', '//example.com/r/a/comments/b/', 'https://reddit.com.evil.test/r/a/comments/b/']) {
      const response = await request(app).get('/api/reddit/comments').query({ permalink });
      assert.equal(response.status, 400);
    }
    assert.equal(fetch.mock.callCount(), 0);
  });
  it('rejects lookalike Coomer domains', async () => {
    const fetch = mock.method(globalThis, 'fetch', async () => new Response(''));
    const response = await request(app).get('/api/coomer/stream').query({ url: 'https://evilcoomer.st/private' });
    assert.equal(response.status, 400);
    assert.equal(fetch.mock.callCount(), 0);
  });
  it('normalizes Reddit errors without exposing upstream response bodies', async () => {
    mock.method(globalThis, 'fetch', async url => String(url).includes('/access_token') ? token() : new Response('private diagnostic', { status: 403 }));
    const response = await request(app).get('/api/subreddit/pics');
    assert.equal(response.status, 403);
    assert.match(response.body.error, /access|unavailable/i);
    assert.doesNotMatch(JSON.stringify(response.body), /private diagnostic/);
    assert.match(response.headers['cache-control'], /no-store/);
  });
  it('accepts a Reddit comment permalink and bounds the upstream request', async () => {
    const fetch = mock.method(globalThis, 'fetch', async url => String(url).includes('/access_token') ? token() : Response.json([
      { kind: 'Listing', data: { children: [{ kind: 't3', data: { id: 'abc' } }] } },
      { kind: 'Listing', data: { children: [] } }
    ]));
    const response = await request(app).get('/api/reddit/comments').query({ permalink: 'https://www.reddit.com/r/pics/comments/abc/title/' });
    assert.equal(response.status, 200);
    assert.equal(new URL(fetch.mock.calls[1].arguments[0]).hostname, 'oauth.reddit.com');
    assert.ok(fetch.mock.calls[1].arguments[1].signal instanceof AbortSignal);
  });
});
