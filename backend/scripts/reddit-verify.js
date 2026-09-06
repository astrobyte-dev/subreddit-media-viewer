import dotenv from 'dotenv';
import app from '../src/app.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });
const subreddit = process.env.REDDIT_VERIFY_SUBREDDIT || 'pics';
if (!/^[a-z0-9_]+$/i.test(subreddit)) throw new Error('Invalid verification subreddit');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let failed = false;
async function check(label, path) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(35000) });
  const payload = await response.json();
  console.log(JSON.stringify({ operation: label, status: response.status, code: payload.code, count: payload.count ?? payload.items?.length, retryAfter: response.headers.get('retry-after') }));
  if (!response.ok) failed = true;
  return payload;
}
try {
  const path = `/api/subreddit/${subreddit}?includeNsfw=true&limit=25`;
  const hot = await check('Hot', `${path}&sort=hot`);
  if (hot.code === 'REDDIT_NOT_CONFIGURED') {
    console.log('LIVE REDDIT IS NOT YET VERIFIED. Complete docs/reddit-access.md.');
  } else {
    await check('New', `${path}&sort=new`);
    await check('Top/week', `${path}&sort=top&timeRange=week`);
    if (hot.after) await check('Pagination', `${path}&after=${encodeURIComponent(hot.after)}`);
    else console.log('Pagination: unverified, no cursor returned.');
    await check('Keyword search', `${path}&keyword=photo&searchScope=post`);
    await check('Community search', `/api/reddit/search-subreddits?q=${subreddit}&nsfw=1`);
    await check('About/related', `/api/reddit/related/${subreddit}`);
    const item = hot.items?.[0];
    if (item) {
      await check('Comments', `/api/reddit/comments?permalink=${encodeURIComponent(item.permalink)}`);
      if (item.author !== '[deleted]') await check('User submissions', `/api/user/${encodeURIComponent(item.author)}?includeNsfw=true&sort=new`);
    } else console.log('Comments/user/media: unverified, no usable posts returned.');
    console.log(JSON.stringify({ operation: 'Media metadata', types: [...new Set((hot.items || []).map(item => item.type))], nsfwItems: (hot.items || []).filter(item => item.nsfw).length }));
    console.log('Complete browser playback and permitted mature-content checks in docs/reddit-access.md. HTTP results alone do not verify playback.');
  }
} catch {
  failed = true;
  console.error('Verification could not finish. Check the local backend and Reddit access.');
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  if (failed) process.exitCode = 1;
}
