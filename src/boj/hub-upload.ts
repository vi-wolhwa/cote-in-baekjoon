/**
 * BaekjoonHub (another extension) uploads an accepted submission to GitHub from the status
 * page, a moment after the result turns final (#287). Our submission tab must stay open
 * until it is done, but only when BaekjoonHub is really at work on this page.
 *
 * Signals it leaves in the page (BaekjoonHub scripts/baekjoon/baekjoon.js, util.js):
 * - While the user's newest submission is still judging, it injects a page script with
 *   the id below. It does so only when it is on, the user is logged in, and it saw the
 *   submission judging, which is also the only case it uploads automatically.
 * - Its upload shows `#BaekjoonHub_progress_elem`, whose class turns `markuploaded` or
 *   `markuploadfailed` at the end (it gives up after 10 s by itself).
 */
import type { StatusRow } from './status';

export const HUB_SCRIPT_ID = 'baekjoonhub-statusrefresh';
export const HUB_PROGRESS_ID = 'BaekjoonHub_progress_elem';
const SETTLED = ['markuploaded', 'markuploadfailed'];
/** The longest the submission tab waits for BaekjoonHub. */
export const HUB_WAIT_MS = 15_000;

/** BaekjoonHub will upload this result: accepted, and it watched the judging here. */
export function hubWillUpload(doc: Document, row: StatusRow): boolean {
  if (row.resultCode !== 'ac' && row.resultCode !== 'pac') return false;
  return doc.getElementById(HUB_SCRIPT_ID) !== null;
}

export function hubUploadSettled(doc: Document): boolean {
  const elem = doc.getElementById(HUB_PROGRESS_ID);
  return elem !== null && SETTLED.some((c) => elem.classList.contains(c));
}

/** Resolves when BaekjoonHub's upload has ended, or after `limitMs`. */
export function waitForHubUpload(doc: Document, limitMs = HUB_WAIT_MS): Promise<void> {
  return new Promise((resolve) => {
    if (hubUploadSettled(doc)) return resolve();
    const finish = () => {
      clearTimeout(timer);
      observer.disconnect();
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (hubUploadSettled(doc)) finish();
    });
    const timer = setTimeout(finish, limitMs);
    observer.observe(doc.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  });
}
