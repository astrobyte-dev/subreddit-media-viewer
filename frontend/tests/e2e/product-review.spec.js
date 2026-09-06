import { test, expect } from '@playwright/test';
import { stubBackend } from './_helpers';

test.beforeEach(async ({ page }) => { await stubBackend(page); });

test('media arrives above the fold and library closes with Escape', async ({ page }) => {
  await page.goto('/?r=pics&media=all');
  const card = page.locator('.beeg-card:not(.skeleton-card)').first();
  await expect(card).toBeVisible();
  expect((await card.boundingBox()).y).toBeLessThan(380);
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Library' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeFocused();
});

test('keyboard favorite does not open the viewer; browser back closes the viewer', async ({ page }) => {
  await page.goto('/?r=pics&media=all');
  const card = page.locator('.beeg-card:not(.skeleton-card)').first();
  const favorite = card.getByRole('button', { name: 'Save to favorites' });
  await favorite.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Remove from favorites' })).toHaveAttribute('aria-pressed', 'true');
  await card.click();
  await expect(page.locator('.modal-backdrop')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
});

test('empty results clear advanced restrictions and media type together', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('subreddit-media-viewer:advanced', JSON.stringify({ minScore: 99999999 })));
  await page.goto('/?r=pics');
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(page.locator('.beeg-card:not(.skeleton-card)').first()).toBeVisible();
});

test('source and author URLs survive refresh', async ({ page }) => {
  await page.route('**/api/youtube/search*', route => route.fulfill({ json: { items: [], after: null } }));
  await page.goto('/?src=youtube&yq=landscapes');
  await expect(page.locator('input[name=q]')).toHaveValue('landscapes');
  await page.reload();
  await expect(page.locator('input[name=q]')).toHaveValue('landscapes');
  await page.route('**/api/user/photographer*', route => route.fulfill({ json: { items: [], after: null } }));
  await page.goto('/?u=photographer');
  await expect(page.getByText("Viewing u/photographer's posts")).toBeVisible();
});

test('feed has reachable exit, favorite, sound, and comment controls', async ({ page }) => {
  await page.route('**/api/reddit/comments*', route => route.fulfill({ json: { comments: [{ id: 'c1', author: 'reader', body: 'A fixture comment', score: 2 }] } }));
  await page.goto('/?r=pics&media=all');
  await page.getByRole('button', { name: 'Enter feed mode' }).click();
  await page.getByRole('button', { name: 'Save to favorites' }).click();
  await expect(page.getByRole('button', { name: 'Remove from favorites' })).toBeVisible();
  await page.getByRole('button', { name: 'Comments', exact: true }).click();
  await expect(page.getByText('A fixture comment')).toBeVisible();
  await page.getByRole('button', { name: 'Close comments' }).click();
  await page.getByRole('button', { name: 'Exit feed' }).click();
  await expect(page).not.toHaveURL(/mode=feed/);
});

test('failed subreddit lookup does not alter the blocklist', async ({ page }) => {
  await page.route('**/api/subreddit/missing*', route => route.fulfill({ status: 404, json: { error: 'Subreddit not found' } }));
  await page.goto('/?r=missing');
  await expect(page.getByText('Subreddit not found')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('subreddit-media-viewer:hidden-subreddits') || '[]'))).toEqual([]);
});

test('long grids keep the final cards reachable after scrolling', async ({ page }) => {
  const items = Array.from({ length: 240 }, (_, index) => ({ id: `long-${index}`, title: `Photo ${index}`, type: 'image', mediaUrl: `https://example.test/${index}.jpg`, author: 'fixture', source: 'reddit', subreddit: 'pics' }));
  await page.route('**/api/subreddit/**', route => route.fulfill({ json: { items, after: null } }));
  await page.goto('/?r=pics&media=all');
  await expect(page.locator('.beeg-card:not(.skeleton-card)').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('button', { name: 'Open Image from r/pics: Photo 239', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 800, height: 600 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('button', { name: 'Open Image from r/pics: Photo 239', exact: true })).toBeVisible();
  expect(await page.locator('.beeg-card').count()).toBeLessThan(100);
});
