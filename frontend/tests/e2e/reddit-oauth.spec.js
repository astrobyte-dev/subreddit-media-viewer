import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { redditOAuthBackend } from './_redditOAuthBackend';

test('authenticated backend supports browse, sorts, pagination, search, viewer, comments and user', async ({ page }) => {
  const backend = await redditOAuthBackend();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: backend.base + url.pathname + url.search });
    expect(await response.text()).not.toMatch(/e2e-secret|e2e-refresh|e2e-access/);
    await route.fulfill({ response });
  });
  await page.route('https://i.redd.it/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="teal"/></svg>' }));
  await page.route('https://v.redd.it/**', route => route.fulfill({ contentType: 'video/mp4', body: fs.readFileSync(new URL('./fixtures/tiny-video.mp4', import.meta.url)) }));
  try {
    await page.goto('/?r=pics&media=all');
    const cards = page.locator('.beeg-card:not(.skeleton-card)');
    await expect(cards.first()).toBeVisible();
    for (const sort of ['new', 'top', 'hot']) {
      await page.getByLabel('Sort posts').selectOption(sort);
      await expect.poll(() => backend.calls.some(url => url.pathname === `/r/pics/${sort}`)).toBe(true);
      await expect(cards.first()).toBeVisible();
    }
    // With two initial cards the visible sentinel automatically loads page two.
    await expect.poll(() => backend.calls.some(url => url.searchParams.get('after') === 't3_page')).toBe(true);
    await expect(cards).toHaveCount(3);
    await cards.first().click();
    await expect(page.getByRole('link', { name: /Open Reddit/ })).toHaveAttribute('href', /www.reddit.com\/r\/pics\/comments\/image/);
    await page.getByRole('button', { name: /^Comments / }).click();
    await expect(page.getByText('Authenticated fixture comment')).toBeVisible();
    await page.getByRole('button', { name: 'Close comments' }).click();
    await page.getByRole('button', { name: /^Comments / }).click();
    await expect(page.getByText('Authenticated fixture comment')).toBeVisible();
    await page.getByRole('button', { name: 'Close comments' }).click();
    await page.getByRole('button', { name: 'u/photographer', exact: true }).click();
    await expect(page.getByText("Viewing u/photographer's posts")).toBeVisible();
    await expect.poll(() => backend.calls.some(url => url.pathname === '/user/photographer/submitted')).toBe(true);
    await page.goto('/?r=pics&media=all&kw=landscape&t=week');
    await expect(cards.first()).toBeVisible();
    await expect.poll(() => backend.calls.some(url => url.pathname === '/r/pics/search' && url.searchParams.get('t') === 'week')).toBe(true);
    await page.reload();
    await expect(page).toHaveURL(/kw=landscape/);
    await cards.filter({ hasText: 'OAuth fixture video' }).click();
    await expect.poll(() => page.locator('.modal-video').evaluate(video => video.readyState)).toBeGreaterThanOrEqual(2);
    await page.goBack();
    await expect(page.locator('.modal-backdrop')).toHaveCount(0);
    const search = page.getByRole('combobox', { name: 'Search categories and subreddits' });
    await search.fill('photo');
    await expect.poll(() => backend.calls.some(url => url.pathname === '/subreddits/search' && url.searchParams.get('q') === 'photo')).toBe(true);
    await expect(page.getByText('From Reddit', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
    expect(backend.calls.filter(url => url.pathname === '/api/v1/access_token')).toHaveLength(1);
  } finally { await page.unrouteAll({ behavior: 'wait' }); await backend.close(); }
});

test('missing Reddit approval/configuration stays an actionable error', async ({ page }) => {
  await page.route('**/api/subreddit/**', route => route.fulfill({ status: 503, json: { error: 'Reddit access is not configured. Complete the backend Reddit setup.', code: 'REDDIT_NOT_CONFIGURED' } }));
  await page.goto('/?r=pics');
  await expect(page.getByText('Reddit access is not configured. Complete the backend Reddit setup.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
  await expect(page.getByText('No posts to show', { exact: true })).toHaveCount(0);
});
