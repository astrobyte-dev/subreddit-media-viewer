import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Buffer } from 'node:buffer';

const here = path.dirname(fileURLToPath(import.meta.url));
const subredditFixturePath = path.join(here, 'fixtures', 'subreddit-pics.json');
const subredditFixture = JSON.parse(fs.readFileSync(subredditFixturePath, 'utf-8'));

const MINIMAL_MP4_BODY = Buffer.alloc(0);
const TINY_VIDEO_BODY = fs.readFileSync(path.join(here, 'fixtures', 'tiny-video.mp4'));

export async function stubBackend(page) {
  await page.route('**/api/subreddit/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(subredditFixture)
    });
  });

  // Ancillary Reddit endpoints still hit upstream and 403/429 under repeated
  // runs, which flakes otherwise-deterministic specs. Stub them empty.
  await page.route('**/api/reddit/search-subreddits*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [] })
    });
  });

  await page.route('**/api/reddit/related/*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [] })
    });
  });

  await page.route('**/api/external/redgifs/*', async (route) => {
    if (route.request().url().includes('/stream')) return route.fallback();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, mp4Url: null, hlsUrl: null })
    });
  });

  await page.route('**/api/external/redgifs/*/stream', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'video/mp4',
      body: MINIMAL_MP4_BODY
    });
  });

  // The fixture's synthetic native-video item points here; serve a real
  // playable clip so <video> can reach HAVE_CURRENT_DATA in playback tests.
  await page.route('https://v.redd.it/e2enative001/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'video/mp4',
      body: TINY_VIDEO_BODY
    });
  });
}
