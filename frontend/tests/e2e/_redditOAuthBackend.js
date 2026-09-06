import assert from 'node:assert/strict';
import process from 'node:process';
import app from '../../../backend/src/app.js';

// Synthetic upstream responses exercise the real Express/auth/normalization stack.
export async function redditOAuthBackend() {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };
  const calls = [];
  Object.assign(process.env, { REDDIT_CLIENT_ID: 'e2e-client', REDDIT_CLIENT_SECRET: 'e2e-secret', REDDIT_REFRESH_TOKEN: 'e2e-refresh', REDDIT_USER_AGENT: 'web:nightfeed:v1.0.0 (by /u/test_owner)' });
  const listing = (children, after = null) => ({ kind: 'Listing', data: { children, after } });
  const child = (id, media = {}) => ({ kind: 't3', data: { id, title: `OAuth fixture ${id}`, author: 'photographer', subreddit: 'pics',
    permalink: `/r/pics/comments/${id}/fixture/`, score: 42, num_comments: 1, over_18: false,
    url: `https://i.redd.it/${id}.jpg`, ...media } });
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    calls.push(url);
    assert.equal(options.headers['User-Agent'], process.env.REDDIT_USER_AGENT);
    if (url.pathname === '/api/v1/access_token') {
      assert.equal(url.origin, 'https://www.reddit.com');
      assert.match(options.headers.Authorization, /^Basic /);
      return Response.json({ access_token: 'e2e-access', token_type: 'bearer', expires_in: 3600, scope: 'read history' });
    }
    assert.equal(url.origin, 'https://oauth.reddit.com');
    assert.equal(options.headers.Authorization, 'Bearer e2e-access');
    if (url.pathname.includes('/comments/')) {
      const id = url.pathname.split('/').at(-1);
      return Response.json([listing([child(id)]), listing([{ kind: 't1', data: { id: 'comment', body: 'Authenticated fixture comment', author: 'reader', score: 2 } }])]);
    }
    if (url.pathname.endsWith('/about')) return Response.json({ kind: 't5', data: { display_name: 'pics', public_description: 'Photography' } });
    if (url.pathname === '/subreddits/search') return Response.json(listing([{ kind: 't5', data: { display_name: 'photography', title: 'Photography', subscribers: 50, over18: false } }]));
    if (url.searchParams.has('after')) return Response.json(listing([child('page2')]));
    return Response.json(listing([child('image'), child('video', { url: 'https://v.redd.it/e2enative001', secure_media: { reddit_video: {
      fallback_url: 'https://v.redd.it/e2enative001/DASH_720.mp4', has_audio: false, duration: 2
    } } })], 't3_page'));
  };
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  return { calls, base: `http://127.0.0.1:${server.address().port}`, close: async () => {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  } };
}
