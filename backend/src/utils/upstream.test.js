import { afterEach, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { fetchUpstream, isCoomerMediaUrl, redditCommentPath } from './upstream.js';
afterEach(() => mock.restoreAll());
it('validates exact media domains and credentials', () => {
  assert.equal(isCoomerMediaUrl('https://n4.coomer.st/data/clip.mp4'), true);
  for (const url of ['https://evilcoomer.st/a', 'http://coomer.st/a', 'https://coomer.st@localhost/a', 'https://coomer.st:3001/a']) assert.equal(isCoomerMediaUrl(url), false);
  assert.equal(redditCommentPath('/r/pics/comments/abc/title/'), '/r/pics/comments/abc/title/');
  assert.throws(() => redditCommentPath('//localhost/r/pics/comments/abc/'));
});
it('bounds requests and refuses unchecked redirects', async () => {
  const stub = mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  await fetchUpstream('https://www.reddit.com');
  assert.equal(stub.mock.calls[0].arguments[1].redirect, 'error');
  assert.ok(stub.mock.calls[0].arguments[1].signal instanceof AbortSignal);
});
