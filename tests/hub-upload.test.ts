// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StatusRow } from '@/boj/status';
import { HUB_PROGRESS_ID, HUB_SCRIPT_ID, hubWillUpload, waitForHubUpload } from '@/boj/hub-upload';
import { isSubmitTabReleaseMessage } from '@/shared/submit-tab';
import { isJudgeReportMessage } from '@/shared/submission';

const row = (resultCode: StatusRow['resultCode']): StatusRow => ({
  solutionId: 7,
  username: 'tester',
  problemId: 1000,
  resultCode,
  resultText: '',
  submittedAt: 1,
});

function addHubScript() {
  const script = document.createElement('script');
  script.id = HUB_SCRIPT_ID;
  document.head.append(script);
}

function addProgress() {
  const elem = document.createElement('div');
  elem.id = HUB_PROGRESS_ID;
  elem.className = 'BaekjoonHub_progress';
  document.body.append(elem);
  return elem;
}

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '<table id="status-table"></table>';
});
afterEach(() => vi.useRealTimers());

describe('BaekjoonHub upload (#287)', () => {
  it('is expected only for an accepted result on a page BaekjoonHub watched', () => {
    expect(hubWillUpload(document, row('ac'))).toBe(false);
    addHubScript();
    expect(hubWillUpload(document, row('ac'))).toBe(true);
    expect(hubWillUpload(document, row('pac'))).toBe(true);
    expect(hubWillUpload(document, row('wa'))).toBe(false);
  });

  it('waits until the upload succeeds or fails', async () => {
    for (const end of ['markuploaded', 'markuploadfailed']) {
      document.body.innerHTML = '';
      let done = false;
      const waiting = waitForHubUpload(document, 60_000).then(() => (done = true));
      const elem = addProgress();
      await Promise.resolve();
      expect(done).toBe(false);
      elem.className = end;
      await waiting;
      expect(done).toBe(true);
    }
  });

  it('gives up after the limit', async () => {
    vi.useFakeTimers();
    let done = false;
    void waitForHubUpload(document, 15_000).then(() => (done = true));
    addProgress();
    await vi.advanceTimersByTimeAsync(14_999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('checks the messages', () => {
    expect(isSubmitTabReleaseMessage({ type: 'cib:submit-tab-release', problemId: 1000 })).toBe(
      true,
    );
    expect(isSubmitTabReleaseMessage({ type: 'cib:submit-tab-release', problemId: 0 })).toBe(false);
    const report = { type: 'cib:judge-report', row: row('ac') };
    expect(isJudgeReportMessage(report)).toBe(true);
    expect(isJudgeReportMessage({ ...report, holdTab: true })).toBe(true);
    expect(isJudgeReportMessage({ ...report, holdTab: 'yes' })).toBe(false);
  });
});
