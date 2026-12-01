/**
 * README feature screenshots: one cropped image per feature, from the built extension and
 * synthetic pages only (scripts/store/problem.html plus made-up hint, tags, an English
 * statement and made-up submit/status pages). Nothing is sent to Baekjoon or Google.
 *
 *   npm run build && PW_CHANNEL=msedge node scripts/store/readme-shots.ts
 *
 * Output: docs/readme/*.png. The full-screen images come from screenshots.ts.
 */
import {
  chromium,
  type FrameLocator,
  type Locator,
  type Page,
  type Worker,
} from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

declare const chrome: { storage: { local: { set(items: object): Promise<void> } } };

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const EXTENSION = path.join(ROOT, '.output', 'chrome-mv3');
const OUT = path.join(ROOT, 'docs', 'readme');
const FIXTURES = path.join(ROOT, 'tests', 'fixtures');
const BOJ = 'https://acmicpc.net';
const ID = 99999;
const EN_ID = 99990;

const WRONG = `import sys
input = sys.stdin.readline

n = int(input())
a = list(map(int, input().split()))
print(sum(x for x in a if x > 0))`;

const RIGHT = `import sys
input = sys.stdin.readline

n = int(input())
a = list(map(int, input().split()))

best = cur = a[0]
for x in a[1:]:
    cur = max(x, cur + x)
    best = max(best, cur)
print(best)`;

const CPP = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    long long best = a[0], cur = a[0];
    for (int i = 1; i < n; i++) {
        cur = max(a[i], cur + a[i]);
        best = max(best, cur);
    }
    cout << best << '\\n';
    return 0;
}`;

// Made-up hint and tags, as a logged-in problem page shows them.
const EXTRA = `<section id="hint"><h2>힌트</h2><div id="problem_hint">
  <p>구간이 \\(i\\)번째 지점에서 끝날 때의 최댓값을 차례로 구해 보자.</p></div></section>
  <section id="problem_tags"><h2>알고리즘 분류</h2><ul class="spoiler-list">
  <li><a href="/problem/tag/41" class="spoiler-link">다이나믹 프로그래밍</a></li>
  <li><a href="/problem/tag/97" class="spoiler-link">누적 합</a></li></ul></section>`;

// A made-up English statement and the Korean the fake translator answers with.
const EN: [string, string][] = [
  [
    'A trail has N viewpoints, and the i-th viewpoint has a view score.',
    '산책로에 전망 지점이 N개 있고, i번째 지점에는 전망 점수가 있다.',
  ],
  [
    'Choose one stretch of consecutive viewpoints so that the total score is as large as possible.',
    '연속한 지점들로 이루어진 구간 하나를 골라 점수의 합이 가장 크게 하라.',
  ],
  ['The first line contains N.', '첫째 줄에 N이 주어진다.'],
  ['Print the largest total.', '가장 큰 합을 출력한다.'],
];

const base = readFileSync(path.join(import.meta.dirname, 'problem.html'), 'utf8');
const problemKo = base.replace(/(<section id="output">[\s\S]*?<\/section>)/, `$1${EXTRA}`);
const problemEn = base
  .replace('산책로의 전망 구간', 'Scenic Trail')
  .replace(/<html lang="ko">/, '<html lang="en">')
  .replace(
    /(<div id="problem_description">)[\s\S]*?(<\/div>)/,
    `$1<p>${EN[0]?.[0]}</p><p>${EN[1]?.[0]}</p>$2`,
  )
  .replace(/(<div id="problem_input">)[\s\S]*?(<\/div>)/, `$1<p>${EN[2]?.[0]}</p>$2`)
  .replace(/(<div id="problem_output">)[\s\S]*?(<\/div>)/, `$1<p>${EN[3]?.[0]}</p>$2`);

/** The submit page fills and presses its button; Baekjoon then shows the status list. */
const submitHtml = readFileSync(path.join(FIXTURES, 'submit-sample.html'), 'utf8').replace(
  '</body>',
  `<script>
    document.getElementById('submit_form').addEventListener('submit', (e) => e.preventDefault());
    setTimeout(() => {
      let value = '';
      document.querySelector('.CodeMirror').CodeMirror = { getValue: () => value, setValue: (v) => { value = v; } };
    }, 100);
  </script></body>`,
);
const statusHtml = readFileSync(path.join(FIXTURES, 'status-sample.html'), 'utf8')
  .replaceAll('href="/problem/1000"', `href="/problem/${ID}"`)
  .replace(
    '</body>',
    `<script>
    const row = document.getElementById('solution-5004');
    row.querySelector('[data-timestamp]').setAttribute('data-timestamp', String(Math.floor(Date.now() / 1000)));
    setTimeout(() => {
      const span = row.querySelector('span.result-text');
      span.className = 'result-text result-ac';
      span.setAttribute('data-color', 'ac');
      span.textContent = '맞았습니다!!';
      row.querySelector('td.memory').textContent = '31120';
      row.querySelector('td.time').textContent = '88';
    }, 2500);
  </script></body>`,
  );

async function setStorage(worker: Worker, items: Record<string, unknown>) {
  await worker.evaluate((v) => chrome.storage.local.set(v), items);
}

async function openIde(page: Page, id = ID): Promise<FrameLocator> {
  await page.goto(`${BOJ}/problem/${id}`);
  await page.getByRole('button', { name: '코딩테스트' }).click();
  const ide = page.frameLocator('#cib-ide-overlay');
  await ide.locator('.cm-content').waitFor();
  return ide;
}

/** Screenshots the box around `targets` (plus `pad`), at most `maxHeight` tall. */
async function crop(targets: Locator | Locator[], name: string, pad = 0, maxHeight = Infinity) {
  const list = Array.isArray(targets) ? targets : [targets];
  const page = list[0]?.page();
  if (!page) throw new Error(name);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  const boxes = await Promise.all(list.map((t) => t.boundingBox()));
  if (boxes.some((b) => !b)) throw new Error(`${name}: not visible`);
  const b = boxes as { x: number; y: number; width: number; height: number }[];
  const x = Math.min(...b.map((r) => r.x)) - pad;
  const y = Math.min(...b.map((r) => r.y)) - pad;
  const right = Math.max(...b.map((r) => r.x + r.width)) + pad;
  const bottom = Math.max(...b.map((r) => r.y + r.height)) + pad;
  const clip = { x, y, width: right - x, height: Math.min(bottom - y, maxHeight) };
  await page.screenshot({ path: path.join(OUT, `${name}.png`), clip });
  console.log(`${name}.png`);
}

mkdirSync(OUT, { recursive: true });
const context = await chromium.launchPersistentContext('', {
  channel: process.env.PW_CHANNEL ?? 'chromium',
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
  args: [
    `--disable-extensions-except=${EXTENSION}`,
    `--load-extension=${EXTENSION}`,
    '--host-resolver-rules=MAP acmicpc.net ~NOTFOUND, MAP *.acmicpc.net ~NOTFOUND, MAP solved.ac ~NOTFOUND, MAP *.solved.ac ~NOTFOUND, MAP translate.googleapis.com ~NOTFOUND',
  ],
});
try {
  await context.route(/^https:\/\/(www\.)?acmicpc\.net\//, (route) => {
    const url = new URL(route.request().url());
    const html = (body: string) => route.fulfill({ contentType: 'text/html; charset=utf-8', body });
    if (url.pathname === `/problem/${EN_ID}`) return html(problemEn);
    if (/^\/problem\/\d+$/.test(url.pathname)) return html(problemKo);
    if (/^\/submit\/\d+$/.test(url.pathname)) return html(submitHtml);
    if (url.pathname === '/status') return html(statusHtml);
    return route.abort();
  });
  // The fake translator: each known English sentence becomes its Korean line.
  await context.route(/^https:\/\/translate\.googleapis\.com\//, (route) => {
    const q = new URLSearchParams(route.request().postData() ?? '').get('q') ?? '';
    const out = EN.reduce((text, [en, ko]) => text.replaceAll(en, ko), q);
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([[[out, q]], null, 'en']),
    });
  });
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  const page = context.pages()[0] ?? (await context.newPage());
  await setStorage(worker, { 'ui:theme': 'dark', 'ui:solution': false });

  // Example run with a failing case: pass/fail per case and the expected output beside it.
  await setStorage(worker, {
    'ui:split': { horizontal: 38, vertical: 45 },
    [`code:${ID}:python`]: { code: WRONG, savedAt: Date.now() },
    'ui:language': 'python3',
  });
  let ide = await openIde(page);
  await ide.getByRole('button', { name: '코드 실행' }).click();
  await ide.getByTestId('summary').waitFor({ timeout: 60_000 });
  await crop(ide.locator('.output-section'), 'run', 0, 420);

  // Adding a test case.
  await ide.getByRole('button', { name: '테스트 케이스 추가하기' }).click();
  await crop(ide.getByRole('dialog'), 'testcase');
  await page.keyboard.press('Escape');

  // Hint and 알고리즘 분류, opened.
  await ide.getByRole('button', { name: /^힌트/ }).click();
  await ide.getByRole('button', { name: /^알고리즘 분류/ }).click();
  const folds = ide.locator('.problem-fold');
  await folds.last().scrollIntoViewIfNeeded();
  await crop([folds.first(), folds.last()], 'hint', 14);

  // Toolbar: solution toggle, keymaps, language.
  await crop(ide.locator('.keymaps').locator('xpath=..'), 'toolbar', 6);

  // Timer popover.
  await ide.getByRole('button', { name: '타이머' }).click();
  await page.waitForTimeout(300);
  await crop([ide.locator('.timer-tool'), ide.locator('.timer-tool [role="dialog"]')], 'timer', 6);
  await page.keyboard.press('Escape');

  // Syntax highlighting: C++.
  await setStorage(worker, {
    'ui:split': { horizontal: 38, vertical: 70 },
    [`code:${ID}:cpp`]: { code: CPP, savedAt: Date.now() },
    'ui:language': 'cpp17',
  });
  ide = await openIde(page);
  await crop(ide.locator('.cm-editor'), 'highlight');

  // Light theme, whole screen.
  await setStorage(worker, { 'ui:theme': 'light', 'ui:split': { horizontal: 38, vertical: 55 } });
  ide = await openIde(page);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: path.join(OUT, 'light.png') });
  console.log('light.png');
  await setStorage(worker, { 'ui:theme': 'dark' });

  // Translation of an English statement: it starts by itself.
  ide = await openIde(page, EN_ID);
  await ide.getByText('기계 번역했어요').waitFor({ timeout: 20_000 });
  await crop(ide.locator('.problem'), 'translate', 0, 480);

  // Submitting: the background tab is filled and submitted, the result comes back.
  await setStorage(worker, {
    [`code:${ID}:python`]: { code: RIGHT, savedAt: Date.now() },
    'ui:language': 'python3',
  });
  ide = await openIde(page);
  const opened = context.waitForEvent('page');
  await ide.getByRole('button', { name: '제출하기' }).click();
  await ide.getByRole('tab', { name: '채점 결과' }).click();
  const tab = await opened;
  // Routes miss the first navigation of a tab the extension opens.
  await tab.goto(`${BOJ}/submit/${ID}`);
  await tab.getByText('잠시 뒤 자동으로 제출합니다').waitFor();
  await page.waitForTimeout(1500);
  await tab
    .goto(`${BOJ}/status?from_mine=1&problem_id=${ID}&user_id=tester`)
    .catch(() => undefined);
  await ide.getByText('맞았습니다!!').first().waitFor({ timeout: 20_000 });
  await ide.getByRole('tab', { name: '채점 결과' }).click();
  await crop(ide.locator('.output-section'), 'submit', 0, 170);
} finally {
  await context.close();
}
