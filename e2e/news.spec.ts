import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** 새 소식 (#276): the bell at the top of the right sidebar and its red dots. */

declare const chrome: {
  storage: { local: { set(items: object): Promise<void>; get(k: string): Promise<object> } };
};

async function openNews(page: Page) {
  const bell = page
    .getByRole('complementary', { name: '도구' })
    .getByRole('button', { name: /^새 소식/ });
  await bell.click();
  const pop = page.getByRole('dialog', { name: '새 소식' });
  await expect(pop).toBeVisible();
  return { bell, pop };
}

test('the bell, its dot, and a release dot cleared by opening one of its features', async ({
  page,
  context,
  extensionId,
}) => {
  // Links go to GitHub: never actually load them here.
  await context.route(/^https:\/\/github\.com\//, (route) => route.abort());
  await page.goto(`chrome-extension://${extensionId}/ide.html`);
  // As if updated from 1.0.0: every release since then is new.
  await page.evaluate(() =>
    chrome.storage.local.set({ 'news:after': '1.0.0', 'news:seen': '1.0.0', 'news:opened': [] }),
  );
  await page.reload();

  const sidebar = page.getByRole('complementary', { name: '도구' });
  // Bell first, then theme and timer, with no divider.
  await expect(sidebar.locator('hr')).toHaveCount(0);
  await expect(page.getByTestId('news-badge')).toBeVisible();
  const badge = await page.getByTestId('news-badge').boundingBox();
  const bellBox = await sidebar.getByRole('button', { name: /^새 소식/ }).boundingBox();
  // The dot sits at the bottom right of the bell.
  expect((badge?.y ?? 0) + (badge?.height ?? 0)).toBeGreaterThan((bellBox?.y ?? 0) + 20);
  expect((badge?.x ?? 0) + (badge?.width ?? 0)).toBeGreaterThan((bellBox?.x ?? 0) + 20);

  const { pop } = await openNews(page);
  // Opening the bell clears its dot at once; the releases keep theirs.
  await expect(page.getByTestId('news-badge')).toHaveCount(0);
  const v110 = pop.getByRole('region', { name: 'v1.1.0' });
  await expect(v110.locator('.news-dot')).toHaveClass(/is-unread/);
  await expect(v110.getByRole('link', { name: /문법 강조 보강/ })).toBeVisible();
  // Only releases carry dots, not their features.
  await expect(v110.locator('.news-item .news-dot')).toHaveCount(0);

  const opened = context.waitForEvent('page');
  await v110.getByRole('link', { name: /문법 강조 보강/ }).click();
  await (await opened).close();
  await expect(v110.locator('.news-dot')).not.toHaveClass(/is-unread/);
  const stored = await page.evaluate(() => chrome.storage.local.get('news:opened'));
  expect(stored).toEqual({ 'news:opened': ['1.1.0'] });

  // Esc closes it; it stays read after a reload.
  await page.keyboard.press('Escape');
  await expect(pop).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('news-badge')).toHaveCount(0);
  const again = await openNews(page);
  await expect(
    again.pop.getByRole('region', { name: 'v1.1.0' }).locator('.news-dot'),
  ).not.toHaveClass(/is-unread/);
  // The list scrolls, and the footer opens every release.
  await expect(again.pop.locator('.news-list')).toHaveCSS('overflow-y', 'auto');
  await expect(
    again.pop.getByRole('link', { name: '모든 릴리스 보기', exact: true }),
  ).toHaveAttribute('href', /\/releases$/);
});

test('opening the timer closes the news, and the other way round', async ({
  page,
  extensionId,
}) => {
  await page.goto(`chrome-extension://${extensionId}/ide.html`);
  const { pop } = await openNews(page);
  const sidebar = page.getByRole('complementary', { name: '도구' });
  await sidebar.getByRole('button', { name: '타이머' }).click();
  await expect(pop).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: '타이머' })).toBeVisible();
  await openNews(page);
  await expect(page.getByRole('dialog', { name: '타이머' })).toHaveCount(0);
});
