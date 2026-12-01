import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bellUnread,
  initialAfter,
  isUnread,
  NEWS,
  NEWS_AFTER_KEY,
  NEWS_OPENED_KEY,
  NEWS_SEEN_KEY,
  parseNewsState,
  releaseBefore,
  releaseDates,
  shownReleases,
  type NewsRelease,
} from '@/shared/news';
import { compareVersions } from '@/shared/update-notice';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const R = (version: string, items = 0): NewsRelease => ({
  version,
  items: Array.from({ length: items }, (_, i) => ({ title: `기능 ${i}`, body: '' })),
});

describe('news data (#276)', () => {
  it('is newest first, one entry per version, every feature titled once', () => {
    for (let i = 1; i < NEWS.length; i++) {
      expect(compareVersions(NEWS[i - 1]?.version ?? '', NEWS[i]?.version ?? '')).toBe(1);
    }
    for (const r of NEWS) {
      expect(r.note !== undefined || r.items.length > 0).toBe(true);
      expect(new Set(r.items.map((i) => i.title)).size).toBe(r.items.length);
      for (const item of r.items) {
        expect(item.link ?? 'https://github.com/').toMatch(/^https:\/\/github\.com\//);
      }
    }
  });

  it('has the running minor release (add it before an x.y.0 release)', () => {
    const [, , patch] = pkg.version.split('.');
    if (patch === '0') expect(NEWS.map((r) => r.version)).toContain(pkg.version);
  });

  it('reads release dates from the changelog release-please writes', () => {
    const dates = releaseDates(
      '## [1.1.0](https://x/compare/v1.0.0...v1.1.0) (2026-11-29)\n\n### 기능\n\n## 1.0.0 (2026-11-25)\n',
    );
    expect(dates.get('1.1.0')).toBe('2026-11-29');
    expect(dates.has('1.0.0')).toBe(false);
    expect(releaseDates(readFileSync('CHANGELOG.md', 'utf8')).get('1.0.0')).toBe('2026-11-25');
  });

  it('shows the releases up to the running version, with dates and release links', () => {
    const news = [R('1.2.0', 1), R('1.1.0', 2)];
    const dates = new Map([['1.1.0', '2026-11-29']]);
    const shown = shownReleases('1.1.1', news, dates);
    expect(shown.map((r) => r.version)).toEqual(['1.1.0']);
    expect(shown[0]).toMatchObject({ date: '2026-11-29' });
    expect(shown[0]?.link).toMatch(/\/releases\/tag\/v1\.1\.0$/);
    expect(shownReleases('1.2.0', news, dates)[0]).not.toHaveProperty('date');
  });
});

describe('red dots (#276)', () => {
  const news = [R('1.2.0', 2), R('1.1.1'), R('1.1.0', 3)];

  it('a release keeps its dot until its notes or one of its features is opened', () => {
    const state = { opened: [], after: '1.1.0' };
    expect(isUnread(R('1.2.0'), state, '1.2.0')).toBe(true);
    expect(isUnread(R('1.1.1'), state, '1.2.0')).toBe(true);
    expect(isUnread(R('1.1.0'), state, '1.2.0')).toBe(false);
    expect(isUnread(R('1.2.0'), { ...state, opened: ['1.2.0'] }, '1.2.0')).toBe(false);
  });

  it('the bell has a dot until it is opened at the newest release', () => {
    expect(bellUnread(news, { opened: [], after: '1.1.1' }, '1.2.0')).toBe(true);
    expect(bellUnread(news, { opened: [], after: '1.1.1', seen: '1.2.0' }, '1.2.0')).toBe(false);
    // Opening releases does not clear the bell, and opening the bell does not clear them.
    expect(bellUnread(news, { opened: ['1.2.0'], after: '1.1.1' }, '1.2.0')).toBe(true);
    expect(bellUnread([], { opened: [] }, '1.2.0')).toBe(false);
  });

  it('a fresh install sees only its own release as new; an update the ones it brought', () => {
    const current = NEWS[0]?.version ?? '1.0.0';
    expect(initialAfter({ reason: 'install' }, current)).toBe(releaseBefore(current));
    expect(initialAfter({ reason: 'update', previousVersion: '1.0.0' }, '1.2.0')).toBe('1.0.0');
    expect(initialAfter({ reason: 'update' }, '1.2.0')).toBeUndefined();
    expect(initialAfter({ reason: 'chrome_update' }, '1.2.0')).toBeUndefined();
    expect(releaseBefore('1.2.0', news)).toBe('1.1.1');
    expect(releaseBefore('1.0.0', news)).toBe('0.0.0');
    // No stored state: the release before the running one is the line.
    expect(isUnread(R('1.2.0'), { opened: [] }, '1.2.0')).toBe(true);
  });

  it('reads stored state defensively', () => {
    expect(
      parseNewsState({
        [NEWS_SEEN_KEY]: '1.2.0',
        [NEWS_AFTER_KEY]: 'x',
        [NEWS_OPENED_KEY]: ['1.1.0', 3, '1.2'],
      }),
    ).toEqual({ seen: '1.2.0', opened: ['1.1.0'] });
    expect(parseNewsState({})).toEqual({ opened: [] });
  });
});
