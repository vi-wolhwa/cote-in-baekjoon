/**
 * Who sent a runtime message to the background: a Baekjoon page (content script) or a page
 * of this extension. Content scripts run on untrusted pages, so handlers check this first.
 */
type Sender = Browser.runtime.MessageSender;

const BOJ_PAGE = /^https:\/\/(?:www\.)?acmicpc\.net(\/[^?#]*)?/;

/** `acmicpc.net` is the canonical host: `www.acmicpc.net` redirects there. */
export function submitUrl(problemId: number): string {
  return `https://acmicpc.net/submit/${problemId}`;
}

/**
 * The problem of the submit page a login page will return to (`/login?next=/submit/1000`):
 * Baekjoon sends a logged-out submit tab there (#248). Undefined for any other page.
 */
export function loginForSubmit(href: string): number | undefined {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (!/^(?:www\.)?acmicpc\.net$/.test(url.hostname) || url.pathname !== '/login') return undefined;
  const m = /^\/submit\/(\d{1,7})\/?$/.exec(url.searchParams.get('next') ?? '');
  return m ? Number(m[1]) : undefined;
}

/** The Baekjoon path (`/submit/1000`, `/status`) a content script message came from. */
export function bojPath(sender: Sender): string | undefined {
  if (sender.id !== browser.runtime.id || !sender.tab || !sender.url) return undefined;
  const m = BOJ_PAGE.exec(sender.url);
  return m ? (m[1] ?? '/') : undefined;
}

/** True for a page of this extension (the IDE frame, the exam page), not a content script. */
export function isExtensionPage(sender: Sender): boolean {
  if (sender.id !== browser.runtime.id || !sender.url) return false;
  try {
    return /^(chrome|moz)-extension:$/.test(new URL(sender.url).protocol);
  } catch {
    return false;
  }
}
