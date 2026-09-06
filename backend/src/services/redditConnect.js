import http from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { requestRedditToken, validateRedditConfig } from './redditAuth.js';
import { createRedditTransport } from './redditTransport.js';
import { RedditError } from './redditErrors.js';

// A temporary loopback listener, never mounted on the LAN-facing Express app.
export async function createRedditConnect({ config, saveToken, port = 8765, fetchImpl = fetch }) {
  validateRedditConfig(config, false);
  const state = randomBytes(32).toString('hex');
  const transport = createRedditTransport({ fetchImpl, now: Date.now, timeoutMs: 15000 });
  let used = false;
  let redirectUri;
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    const url = new URL(req.url, redirectUri);
    const actual = Buffer.from(url.searchParams.get('state') || '');
    const expected = Buffer.from(state);
    if (req.method !== 'GET' || url.pathname !== '/reddit/callback' || used
        || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      res.writeHead(400).end('Invalid authorization callback.');
      return;
    }
    used = true;
    if (url.searchParams.has('error') || !url.searchParams.get('code')) {
      res.writeHead(400).end('Reddit authorization was not completed. Run the connection helper again.');
      return;
    }
    try {
      const payload = await requestRedditToken(config, {
        grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: redirectUri
      }, transport);
      if (typeof payload.refresh_token !== 'string' || !/^[\x21-\x7e]+$/.test(payload.refresh_token)) throw new RedditError('REDDIT_MALFORMED');
      await saveToken(payload.refresh_token);
      res.end('Reddit connected. You can close this tab and restart Nightfeed.');
    } catch (error) {
      res.writeHead(error instanceof RedditError ? error.status : 500).end('Reddit connection failed. Check approval and backend configuration, then run the helper again.');
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  redirectUri = `http://127.0.0.1:${server.address().port}/reddit/callback`;
  const url = new URL('https://www.reddit.com/api/v1/authorize');
  for (const [key, value] of Object.entries({ client_id: config.clientId, response_type: 'code', state, redirect_uri: redirectUri, duration: 'permanent', scope: 'read history' })) url.searchParams.set(key, value);
  const close = () => new Promise(resolve => { server.close(resolve); server.closeIdleConnections(); });
  const timer = setTimeout(close, 5 * 60 * 1000);
  timer.unref();
  return { authorizationUrl: url.href, close: () => { clearTimeout(timer); return close(); } };
}
