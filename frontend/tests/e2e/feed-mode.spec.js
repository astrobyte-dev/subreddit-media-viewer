import { test, expect } from '@playwright/test';
import { stubBackend } from './_helpers';

const ENTER_FEED = '[aria-label="Enter feed mode"]:visible';
const FEED_REGION = '[role="region"][aria-label="Feed mode"]';
const GRID_ITEM = '.beeg-card:not(.skeleton-card)';

async function waitForGrid(page) {
  await expect(page.locator(GRID_ITEM).first()).toBeVisible({ timeout: 20_000 });
  const count = await page.locator(GRID_ITEM).count();
  expect(count, 'precondition: grid must have at least one item').toBeGreaterThan(0);
}

async function enterFeed(page) {
  await page.locator(ENTER_FEED).click();
  await expect(page.locator(FEED_REGION)).toBeVisible();
}

test.describe('feed mode', () => {
  test.beforeEach(async ({ page }) => {
    await stubBackend(page);
  });

  test('clicking Enter Feed sets mode=feed in the URL', async ({ page }) => {
    await page.goto('/?r=pics');
    await waitForGrid(page);
    await enterFeed(page);
    await expect(page).toHaveURL(/mode=feed/);
  });

  test('native video controls are absent in feed mode', async ({ page }) => {
    await page.goto('/?r=pics');
    await waitForGrid(page);
    await enterFeed(page);

    const videoCount = await page.locator(`${FEED_REGION} video`).count();
    if (videoCount === 0) {
      test.skip(true, 'no video items in current grid; controls assertion not applicable');
    }
    const allChromeless = await page.locator(`${FEED_REGION} video`).evaluateAll(
      (videos) => videos.every((v) => v.controls === false)
    );
    expect(allChromeless, 'every <video> in feed mode must have controls=false').toBe(true);
  });

  test('Esc exits feed mode back to the grid', async ({ page }) => {
    await page.goto('/?r=pics');
    await waitForGrid(page);
    await enterFeed(page);

    await page.keyboard.press('Escape');
    await expect(page.locator(FEED_REGION)).toBeHidden();
    await expect(page).not.toHaveURL(/mode=feed/);
    await expect(page.locator(GRID_ITEM).first()).toBeVisible();
  });

  test('browser back exits feed mode without leaving the app', async ({ page }) => {
    await page.goto('/?r=pics');
    await waitForGrid(page);
    const baseUrl = page.url();
    await enterFeed(page);

    await page.goBack();
    await expect(page.locator(FEED_REGION)).toBeHidden();
    await expect(page).not.toHaveURL(/mode=feed/);
    await expect(page.locator(GRID_ITEM).first()).toBeVisible();
    expect(new URL(page.url()).origin, 'still on the app origin').toBe(new URL(baseUrl).origin);
  });

  test('direct URL with ?mode=feed lands in feed mode', async ({ page }) => {
    await page.goto('/?r=pics&mode=feed');
    await expect(page.locator(FEED_REGION)).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/mode=feed/);
  });

  test('exiting feed mode restores grid scroll position', async ({ page }) => {
    await page.goto('/?r=pics&media=all');
    await waitForGrid(page);

    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForFunction(() => window.scrollY > 100, undefined, { timeout: 2_000 }).catch(() => {});
    const beforeY = await page.evaluate(() => window.scrollY);
    if (beforeY < 50) {
      test.skip(true, 'grid not tall enough to scroll meaningfully in this viewport');
    }

    // dispatchEvent instead of click: Playwright's pre-click actionability
    // scroll treats the sticky topbar button as living at its flow position
    // (top of document) and scrolls there first, which zeroes the scroll
    // position this test is asserting on. A real tap does not do that.
    await page.locator(ENTER_FEED).dispatchEvent('click');
    await expect(page.locator(FEED_REGION)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(FEED_REGION)).toBeHidden();

    await page.waitForFunction(
      (target) => Math.abs(window.scrollY - target) < 100,
      beforeY,
      { timeout: 3_000 }
    );
    const afterY = await page.evaluate(() => window.scrollY);
    expect(Math.abs(afterY - beforeY), 'scroll restored within 100px').toBeLessThan(100);
  });
});
