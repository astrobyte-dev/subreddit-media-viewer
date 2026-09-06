import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createRedditConnect } from './redditConnect.js';

const config = { clientId: 'client', clientSecret: 'secret', userAgent: 'web:nightfeed:v1.0.0 (by /u/test_owner)' };

it('builds permanent read/history authorization and exchanges a single state-checked callback', async () => {
  const saved = [];
  const calls = [];
  const connection = await createRedditConnect({ config, port: 0, saveToken: async value => saved.push(value), fetchImpl: async (url, options) => {
    calls.push({ url, options });
    return Response.json({ access_token: 'access', refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, scope: 'read history' });
  } });
  try {
    const auth = new URL(connection.authorizationUrl);
    assert.equal(auth.origin, 'https://www.reddit.com');
    assert.equal(auth.searchParams.get('duration'), 'permanent');
    assert.equal(auth.searchParams.get('scope'), 'read history');
    const callback = new URL(auth.searchParams.get('redirect_uri'));
    assert.equal(callback.hostname, '127.0.0.1');
    callback.searchParams.set('state', 'wrong');
    callback.searchParams.set('code', 'one-time-code');
    assert.equal((await fetch(callback)).status, 400);
    assert.equal(calls.length, 0);
    callback.searchParams.set('state', auth.searchParams.get('state'));
    const response = await fetch(callback);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.doesNotMatch(await response.text(), /one-time-code|refresh|access|secret/);
    assert.deepEqual(saved, ['refresh']);
    const form = new URLSearchParams(calls[0].options.body);
    assert.equal(form.get('grant_type'), 'authorization_code');
    assert.equal(form.get('redirect_uri'), auth.searchParams.get('redirect_uri'));
    assert.equal(form.get('code'), 'one-time-code');
  } finally { await connection.close(); }
});

it('handles consent denial and rejected exchanges without reflecting sensitive data', async () => {
  for (const denied of [true, false]) {
    const connection = await createRedditConnect({ config, port: 0, saveToken: () => assert.fail('saved'), fetchImpl: async () => Response.json({ error: 'invalid_grant', description: 'sensitive' }, { status: 400 }) });
    try {
      const auth = new URL(connection.authorizationUrl);
      const callback = new URL(auth.searchParams.get('redirect_uri'));
      callback.searchParams.set('state', auth.searchParams.get('state'));
      callback.searchParams.set(denied ? 'error' : 'code', 'sensitive');
      const response = await fetch(callback);
      assert.equal(response.status, denied ? 400 : 401);
      assert.doesNotMatch(await response.text(), /sensitive/);
    } finally { await connection.close(); }
  }
});
