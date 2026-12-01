import { readFileSync } from 'node:fs';
import type { BrowserContext, FrameLocator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { serveBaekjoon, submitTabInfo } from './exam-helpers';

/**
 * Practice submission in a background tab (ADR-0002, 2026-11-24): no popup window, a spinner
 * in the IDE, '직접 확인' to look at the tab, and '결과 다시 확인' after it closed early.
 */

async function openIde(page: Page) {
  await page.goto('https://acmicpc.net/problem/1000');
  await page.getByRole('button', { name: '코딩테스트' }).click();
  const ide = page.frameLocator('#cib-ide-overlay');
  await expect(ide.getByRole('heading', { name: '테스트용 덧셈' })).toBeVisible();
  return ide;
}

async function typeCode(page: Page, ide: FrameLocator, code: string) {
  const content = ide.locator('.cm-content');
  await expect(async () => {
    await content.click();
    await expect(ide.locator('.cm-editor')).toHaveClass(/cm-focused/, { timeout: 500 });
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(code);
    await expect(content).toContainText(code.slice(-10), { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}

/** The IDE frame: an extension page, which can see tabs and windows. */
function ideFrame(page: Page) {
  const frame = page.frames().find((f) => f.url().includes('/ide.html'));
  if (!frame) throw new Error('no IDE frame');
  return frame;
}

async function submit(context: BrowserContext, ide: FrameLocator) {
  const opened = context.waitForEvent('page');
  await ide.getByRole('button', { name: '제출하기' }).click();
  await ide.getByRole('tab', { name: '채점 결과' }).click();
  return opened;
}

test('submits in a background tab with a spinner, 직접 확인 and the result', async ({
  page,
  context,
}) => {
  await serveBaekjoon(context);
  const ide = await openIde(page);
  await typeCode(page, ide, 'console.log(3);');
  const tab = await submit(context, ide);

  // No new window, and the user stays on the problem page.
  expect(await submitTabInfo(ideFrame(page), 1000)).toEqual({ windows: 1, active: false });

  // Routes miss the first navigation of a tab the extension opens: load it again.
  await tab.goto('https://acmicpc.net/submit/1000');
  const progress = ide.getByTestId('submit-progress');
  await expect(progress).toContainText('제출 중');
  await expect(progress.locator('.spinner')).toBeVisible();
  await expect(tab.getByText('잠시 뒤 자동으로 제출합니다')).toBeVisible();

  // 직접 확인 brings the tab to the front.
  await progress.getByRole('button', { name: '직접 확인' }).click();
  await expect.poll(async () => (await submitTabInfo(ideFrame(page), 1000)).active).toBe(true);

  // Baekjoon goes on to the status page; the IDE shows judging, then the result.
  const closed = tab.waitForEvent('close', { timeout: 15_000 });
  await tab.goto('https://acmicpc.net/status?from_mine=1&problem_id=1000&user_id=tester');
  const judging = ide.getByTestId('submit-judging');
  await expect(judging).toContainText('채점 중');
  await expect(judging.locator('.spinner')).toBeVisible();
  await closed;
  await expect(ide.getByTestId('judge')).toContainText('맞았습니다!! (44ms, 8.8MB)');
  // 맞았습니다: the left pane moves from 문제 설명 to 제출 기록 (#241).
  await expect(ide.getByRole('tab', { name: '제출 기록' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(ide.getByRole('tab', { name: '내 제출' })).toHaveAttribute('aria-selected', 'true');
  // After judging, a link to Baekjoon's status page lets the user check it there.
  const link = ide.getByTestId('status-link');
  await expect(link).toHaveText('채점 현황 보기 ↗');
  await expect(link).toHaveAttribute('target', '_blank');
  const href = new URL((await link.getAttribute('href')) ?? '');
  expect(href.origin + href.pathname).toBe('https://www.acmicpc.net/status');
  expect(href.searchParams.get('problem_id')).toBe('1000');
});

test('closing the tab early offers 결과 다시 확인, which reads the status list', async ({
  page,
  context,
}) => {
  await serveBaekjoon(context);
  const ide = await openIde(page);
  await typeCode(page, ide, 'console.log(3);');
  const tab = await submit(context, ide);
  await tab.goto('https://acmicpc.net/submit/1000');
  await expect(tab.getByText('잠시 뒤 자동으로 제출합니다')).toBeVisible();
  // Closed by mistake before the result came.
  await tab.close();
  const lost = ide.getByTestId('submit-lost');
  await expect(lost).toContainText('결과를 아직 못 받았어요');

  const opened = context.waitForEvent('page');
  await lost.getByRole('button', { name: '결과 다시 확인' }).click();
  const status = await opened;
  expect(await submitTabInfo(ideFrame(page), 1000)).toEqual({ windows: 1, active: false });
  const closed = status.waitForEvent('close', { timeout: 15_000 });
  // The user's own status list (the handle came from the problem page's header).
  await status.goto('https://acmicpc.net/status?problem_id=1000&user_id=tester');
  await expect(ide.getByTestId('submit-judging')).toContainText('채점 중');
  await closed;
  await expect(ide.getByTestId('judge')).toContainText('맞았습니다!!');
});

test('a long 기다리는 중 explains that the wait is Baekjoon judge servers', async ({
  page,
  context,
}) => {
  test.setTimeout(45_000);
  await serveBaekjoon(context);
  // Our submission waits in Baekjoon's queue for 12 seconds, then judging starts.
  await context.route(/^https:\/\/(www\.)?acmicpc\.net\/status/, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: readFileSync('tests/fixtures/status-sample.html', 'utf8').replace(
        '</body>',
        `<script>
    const row = document.getElementById('solution-5004');
    row.querySelector('[data-timestamp]').setAttribute('data-timestamp', String(Math.floor(Date.now() / 1000)));
    const span = row.querySelector('span.result-text');
    const show = (code, text) => {
      span.className = 'result-text result-' + code;
      span.setAttribute('data-color', code);
      span.textContent = text;
    };
    show('wait', '기다리는 중');
    setTimeout(() => show('judging', '채점 중 (20%)'), 12000);
  </script></body>`,
      ),
    }),
  );
  const ide = await openIde(page);
  await typeCode(page, ide, 'console.log(3);');
  const tab = await submit(context, ide);
  await tab.goto('https://acmicpc.net/submit/1000');
  await expect(tab.getByText('잠시 뒤 자동으로 제출합니다')).toBeVisible();
  await tab.goto('https://acmicpc.net/status?from_mine=1&problem_id=1000&user_id=tester');

  const judging = ide.getByTestId('submit-judging');
  await expect(judging).toContainText('기다리는 중');
  const note = ide.getByTestId('judge-wait-note');
  await expect(note).toHaveCount(0);
  await expect(note).toHaveText('기다리는 시간은 백준 채점 서버 상황에 따라 달라져요.', {
    timeout: 15_000,
  });
  // Judging moves on: the note goes.
  await expect(judging).toContainText('채점 중 (20%)', { timeout: 10_000 });
  await expect(note).toHaveCount(0);
});

test('a submission that needs the user says so, with 직접 확인 emphasized', async ({
  page,
  context,
}) => {
  await serveBaekjoon(context);
  const ide = await openIde(page);
  // A string Baekjoon's firewall may reject: auto-submit hands over to the user.
  await typeCode(page, ide, 'let n = 2; while (n --> 0) console.log(n);');
  const tab = await submit(context, ide);
  await tab.goto('https://acmicpc.net/submit/1000');
  const needs = ide.getByTestId('submit-needs-user');
  await expect(needs).toContainText('직접 확인이 필요해요');
  await expect(needs).toContainText('방화벽');
  const button = needs.getByRole('button', { name: '직접 확인' });
  await expect(button).toHaveClass(/is-primary/);
  await button.click();
  await expect.poll(async () => (await submitTabInfo(ideFrame(page), 1000)).active).toBe(true);
});

test('a logged-out submission asks for a login, then submits after it (#248)', async ({
  page,
  context,
}) => {
  await serveBaekjoon(context);
  // Baekjoon's login page: the routes added last are asked first.
  await context.route(/^https:\/\/(www\.)?acmicpc\.net\/login/, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><title>로그인</title><form action="/signin"></form>',
    }),
  );
  const ide = await openIde(page);
  await typeCode(page, ide, 'console.log(3);');
  const tab = await submit(context, ide);
  // Logged out, Baekjoon sends the submit tab to its login page.
  await tab.goto('https://acmicpc.net/login?next=%2Fsubmit%2F1000');
  const needs = ide.getByTestId('submit-needs-user');
  await expect(needs).toContainText('로그인되어 있지 않아요');
  await expect(needs.getByRole('button', { name: '직접 확인' })).toBeVisible();
  // After the login it returns to the submit page, which submits the kept code.
  await tab.goto('https://acmicpc.net/submit/1000');
  await expect(needs).toHaveCount(0);
  await expect(ide.getByTestId('submit-progress')).toBeVisible();
});

test('the solve time comment goes on top of the code sent, never into the editor (#263)', async ({
  page,
  context,
}) => {
  await serveBaekjoon(context);
  const ide = await openIde(page);
  await typeCode(page, ide, 'console.log(3);');
  await ide.getByRole('button', { name: '타이머' }).click();
  const pop = ide.getByRole('dialog', { name: '타이머' });
  await pop.getByRole('button', { name: '시작' }).click();
  const toggle = pop.getByRole('switch', { name: '제출 코드에 풀이 시간 남기기' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  // Each help icon shows its tooltip at once, right under the icon.
  const icons = pop.getByRole('button', { name: '도움말' });
  await expect(icons).toHaveCount(2);
  for (const icon of await icons.all()) {
    await icon.hover();
    const tip = ide.getByRole('tooltip').filter({ visible: true });
    await expect(tip).toHaveCount(1);
    const [i, t] = [await icon.boundingBox(), await tip.boundingBox()];
    expect(t?.y ?? 0).toBeGreaterThan((i?.y ?? 0) + (i?.height ?? 0));
    expect(Math.abs((t?.x ?? 0) + (t?.width ?? 0) - ((i?.x ?? 0) + (i?.width ?? 0)))).toBeLessThan(
      12,
    );
  }
  // The icon in the time area does not stick out past the mode switch.
  const modes = await pop.getByRole('radiogroup', { name: '종류' }).boundingBox();
  const top = await icons.first().boundingBox();
  expect((top?.x ?? 0) + (top?.width ?? 0)).toBeLessThanOrEqual(
    (modes?.x ?? 0) + (modes?.width ?? 0) + 0.5,
  );

  await expect(ide.getByTestId('timer-badge')).toHaveText(/^00:0[1-9]$/, { timeout: 5_000 });
  await submit(context, ide);
  const sent = await ideFrame(page).evaluate(async () => {
    const api = (
      globalThis as unknown as {
        chrome: {
          storage: { session: { get(k: string): Promise<Record<string, { code?: string }>> } };
        };
      }
    ).chrome;
    return (await api.storage.session.get('cib:pending:1000'))['cib:pending:1000']?.code;
  });
  expect(sent).toMatch(/^\/\/ 풀이 시간: 00:00:0\d\n\nconsole\.log\(3\);/);
  await expect(ide.locator('.cm-content')).not.toContainText('풀이 시간');
});
