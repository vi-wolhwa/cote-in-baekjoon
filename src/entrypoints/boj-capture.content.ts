/**
 * Ranking (맞힌 사람, 숏코딩) and source pages, and the login page a source page sends a logged-out
 * user to: in a tab the background opened to read them for the 제출 기록 tab (ADR-0012), parse
 * the page and hand it over. A logged-out submit tab lands on the login page too (#248): it
 * tells the background so the IDE asks the user to log in. Anywhere else this does nothing.
 */
import { answerCapture } from '@/boj/capture-answer';
import { loginForSubmit } from '@/boj/sender';
import type { SubmitProgressMessage } from '@/shared/submit-tab';

export default defineContentScript({
  matches: [
    'https://acmicpc.net/short/status/*',
    'https://www.acmicpc.net/short/status/*',
    'https://acmicpc.net/problem/status/*',
    'https://www.acmicpc.net/problem/status/*',
    'https://acmicpc.net/source/*',
    'https://www.acmicpc.net/source/*',
    'https://acmicpc.net/login*',
    'https://www.acmicpc.net/login*',
  ],
  runAt: 'document_idle',
  async main() {
    if (await answerCapture(document, location.href)) return;
    const problemId = loginForSubmit(location.href);
    if (problemId === undefined) return;
    // The background ignores this unless the tab is one of our submission tabs.
    const message: SubmitProgressMessage = {
      type: 'cib:submit-progress',
      problemId,
      state: 'needs-user',
      reason: 'login',
    };
    await browser.runtime.sendMessage(message).catch(() => undefined);
  },
});
