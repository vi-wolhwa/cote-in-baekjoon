/**
 * 새 소식 (#276, ADR-0020): the releases and the new features users should know about, shown
 * from the bell at the top of the IDE's right sidebar. Shipped inside the extension, so no
 * request is made to read them; they arrive with the version they describe.
 *
 * Add a release here before each x.y.0 release (docs/ops/maintenance.md). Bug fixes are not
 * listed one by one: a release with only fixes gets a one-line note. Titles end in a noun
 * ("문법 강조 보강"); a feature links to its PR, which shows a before/after.
 */
import changelog from '../../CHANGELOG.md?raw';
import { REPO_URL } from './report';
import { compareVersions, releaseUrl } from './update-notice';

export interface NewsItem {
  title: string;
  body: string;
  /** The PR (with a before/after) or the issue. */
  link?: string;
}

export interface NewsRelease {
  version: string;
  /** One line for a release without listed features ("버그 수정"). */
  note?: string;
  items: NewsItem[];
}

const pr = (n: number) => `${REPO_URL}/pull/${n}`;

/** Newest first. */
export const NEWS: readonly NewsRelease[] = [
  {
    version: '1.2.0',
    items: [
      {
        title: '새 소식 알림',
        body: '오른쪽 패널의 종에서 새 버전과 새 기능 소식을 봐요.',
        link: pr(282),
      },
      {
        title: '제출 코드에 풀이 시간 주석 추가',
        body: '타이머 창에서 켜면 제출하는 코드 맨 위에 // 풀이 시간: 00:25:13 이 들어가요.',
        link: pr(272),
      },
      {
        title: '타이머 초과 시간 표시',
        body: '시간이 지나면 넘긴 시간을 빨간 글씨로 이어서 보여 줘요.',
        link: pr(271),
      },
      {
        title: '풀이 화면을 닫으면 일시정지, 다시 열면 자동 재개',
        body: '풀이 화면을 닫거나 브라우저를 꺼도 스톱워치·타이머가 멈췄다가, 다시 열면 이어서 재요.',
        link: pr(270),
      },
      {
        title: '업데이트 알림에서 모든 릴리스 보기',
        body: "확장 팝업의 '변경 내용'이 건너뛴 버전까지 볼 수 있는 릴리스 목록을 열어요.",
        link: pr(279),
      },
    ],
  },
  { version: '1.1.1', note: '버그 수정', items: [] },
  {
    version: '1.1.0',
    items: [
      {
        title: '문법 강조 보강',
        body: '12개 언어에서 타입, 함수 호출, Math·std 같은 내장 객체에 색을 입혀요.',
        link: pr(244),
      },
      {
        title: '힌트·알고리즘 분류 접기',
        body: '풀이를 방해하지 않게 닫아 두고, 제목을 누르면 펼쳐져요.',
        link: pr(245),
      },
      {
        title: '정답 시 제출 기록 자동 전환',
        body: '맞았습니다!!를 받으면 왼쪽 패널이 내 제출로 바뀌어요.',
        link: pr(246),
      },
      {
        title: '왼쪽 패널 기본 폭 35%로 조정',
        body: '어느 화면 크기에서나 문제 영역이 35%로 시작해요.',
        link: pr(242),
      },
    ],
  },
  { version: '1.0.0', note: '크롬 웹스토어 정식 출시', items: [] },
];

/** Release dates from CHANGELOG.md ("## [1.1.0](…) (2026-11-29)"), which release-please writes. */
export function releaseDates(text: string): Map<string, string> {
  const dates = new Map<string, string>();
  for (const m of text.matchAll(/^## \[(\d+\.\d+\.\d+)\]\([^)]*\) \((\d{4}-\d{2}-\d{2})\)/gm)) {
    if (m[1] && m[2]) dates.set(m[1], m[2]);
  }
  return dates;
}

const DATES = releaseDates(changelog);

export interface ShownRelease extends NewsRelease {
  date?: string;
  link: string;
}

/** The releases up to the running version, newest first, with dates and release links. */
export function shownReleases(current: string, news = NEWS, dates = DATES): ShownRelease[] {
  return news
    .filter((r) => compareVersions(r.version, current) <= 0)
    .map((r) => {
      const date = dates.get(r.version);
      return { ...r, link: releaseUrl(r.version), ...(date ? { date } : {}) };
    });
}

// ---------------------------------------------------------------------------
// Read state (storage.local)

/** The newest release whose news the user saw by opening the bell. */
export const NEWS_SEEN_KEY = 'news:seen';
/** Releases opened: their release notes or one of their features was clicked. */
export const NEWS_OPENED_KEY = 'news:opened';
/** Releases up to this version were out before the user had this feature: never unread. */
export const NEWS_AFTER_KEY = 'news:after';

export interface NewsState {
  seen?: string;
  opened: string[];
  after?: string;
}

const VERSION = /^\d+\.\d+\.\d+$/;
const isVersion = (v: unknown): v is string => typeof v === 'string' && VERSION.test(v);

/** Stored values (untrusted: older versions, hand edits) as a state. */
export function parseNewsState(items: Record<string, unknown>): NewsState {
  const opened = items[NEWS_OPENED_KEY];
  const state: NewsState = {
    opened: Array.isArray(opened) ? opened.filter(isVersion).slice(-100) : [],
  };
  if (isVersion(items[NEWS_SEEN_KEY])) state.seen = items[NEWS_SEEN_KEY];
  if (isVersion(items[NEWS_AFTER_KEY])) state.after = items[NEWS_AFTER_KEY];
  return state;
}

/** The release before `current` in the news, or '0.0.0': a fresh install sees `current` as new. */
export function releaseBefore(current: string, news = NEWS): string {
  return news.find((r) => compareVersions(r.version, current) < 0)?.version ?? '0.0.0';
}

/** A release shows a red dot until it is opened, unless it came out before `after`. */
export function isUnread(release: NewsRelease, state: NewsState, current: string): boolean {
  const after = state.after ?? releaseBefore(current);
  return compareVersions(release.version, after) > 0 && !state.opened.includes(release.version);
}

/** The bell shows a red dot while a release newer than the one last seen is out. */
export function bellUnread(
  releases: readonly NewsRelease[],
  state: NewsState,
  current: string,
): boolean {
  const latest = releases[0]?.version;
  if (!latest) return false;
  const seen = state.seen ?? state.after ?? releaseBefore(current);
  return compareVersions(latest, seen) > 0;
}

/**
 * `news:after` for an `onInstalled` event, when not set yet: a fresh install starts after the
 * release before it (its own release is new); an update after the version it came from.
 */
export function initialAfter(
  details: { reason: string; previousVersion?: string },
  current: string,
): string | undefined {
  if (details.reason === 'install') return releaseBefore(current);
  if (details.reason === 'update' && isVersion(details.previousVersion)) {
    return details.previousVersion;
  }
  return undefined;
}
