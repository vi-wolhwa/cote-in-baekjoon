import {
  handleJudgeReport,
  handleLanguageMissing,
  handleLanguageMissingQuery,
  handlePendingQuery,
  handleSubmitRequest,
  handleWatchQuery,
} from '@/boj/submission-service';
import {
  handleRecheck,
  handleSubmitProgress,
  handleSubmitTabRelease,
  handleSubmitTabRemoved,
} from '@/boj/submit-tab-service';
import {
  isRecheckMessage,
  isSubmitProgressMessage,
  isSubmitTabReleaseMessage,
} from '@/shared/submit-tab';
import {
  handleCaptureCancel,
  handleCaptureQuery,
  handleCaptureRequest,
  handleCaptureResult,
  handleCaptureTabRemoved,
} from '@/exam/capture';
import {
  isCaptureCancelMessage,
  isCaptureQueryMessage,
  isCaptureRequestMessage,
  isCaptureResultMessage,
} from '@/exam/capture-contract';
import { handleOpenExamSetup } from '@/exam/open-setup';
import { initialAfter, NEWS_AFTER_KEY } from '@/shared/news';
import { isOpenExamSetupMessage } from '@/shared/messages';
import {
  isJudgeReportMessage,
  isLanguageMissingMessage,
  isLanguageMissingQuery,
  isPendingQueryMessage,
  isSubmitRequestMessage,
  isWatchQueryMessage,
} from '@/shared/submission';

import {
  handleStatusCaptureQuery,
  handleStatusCaptureResult,
  handleStatusPageRequest,
  handleStatusTabRemoved,
} from '@/boj/status-capture';
import {
  isStatusCaptureQuery,
  isStatusCaptureResult,
  isStatusPageRequest,
} from '@/shared/status-page';

import { cleanupStorage } from '@/shared/storage-cleanup';
import { noticeFor, UPDATE_NOTICE_KEY } from '@/shared/update-notice';

export default defineBackground(() => {
  // Old submission records and expired drafts (ADR-0012 개정 3): on install, update and start.
  const cleanup = () =>
    void cleanupStorage().catch((error: unknown) => console.error('[cib] cleanup failed', error));
  browser.runtime.onInstalled.addListener(cleanup);
  // A store update (ADR-0014): the popup says which version arrived; the badge points to it.
  // 새 소식 (#276): releases from before this install or update never show as unread.
  browser.runtime.onInstalled.addListener((details) => {
    const after = initialAfter(details, browser.runtime.getManifest().version);
    if (!after) return;
    void browser.storage.local.get(NEWS_AFTER_KEY).then((items) => {
      if (items[NEWS_AFTER_KEY] === undefined) {
        return browser.storage.local.set({ [NEWS_AFTER_KEY]: after });
      }
    });
  });
  browser.runtime.onInstalled.addListener((details) => {
    const notice = noticeFor(details, browser.runtime.getManifest().version);
    if (!notice) return;
    void browser.storage.local.set({ [UPDATE_NOTICE_KEY]: notice });
    void browser.action.setBadgeBackgroundColor({ color: '#3396F4' });
    void browser.action.setBadgeText({ text: 'N' });
  });
  browser.runtime.onStartup.addListener(cleanup);
  // A background tab closed early: a submission (ADR-0002) or a mock exam problem being
  // read (ADR-0005) or a status page being read (ADR-0012) did not finish.
  browser.tabs.onRemoved.addListener((tabId) => {
    handleStatusTabRemoved(tabId);
    handleSubmitTabRemoved(tabId).catch((error: unknown) =>
      console.error('[cib] submit tab cleanup failed', error),
    );
    handleCaptureTabRemoved(tabId).catch((error: unknown) =>
      console.error('[cib] capture cleanup failed', error),
    );
  });
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    const reply = route(message, sender);
    if (!reply) return undefined;
    reply.then(sendResponse, (error: unknown) => {
      console.error('[cib] message failed', error);
      sendResponse(undefined);
    });
    return true; // Keeps the channel open for the async response.
  });
});

function route(message: unknown, sender: Browser.runtime.MessageSender): Promise<unknown> | null {
  if (isSubmitRequestMessage(message)) return handleSubmitRequest(message, sender);
  if (isPendingQueryMessage(message)) return handlePendingQuery(message, sender);
  if (isWatchQueryMessage(message)) return handleWatchQuery(sender);
  if (isJudgeReportMessage(message)) return handleJudgeReport(message, sender);
  if (isLanguageMissingMessage(message)) return handleLanguageMissing(message, sender);
  if (isLanguageMissingQuery(message)) return handleLanguageMissingQuery(sender);
  if (isOpenExamSetupMessage(message)) return handleOpenExamSetup(message, sender);
  if (isSubmitProgressMessage(message)) return handleSubmitProgress(message, sender);
  if (isRecheckMessage(message)) return handleRecheck(message, sender);
  if (isSubmitTabReleaseMessage(message)) return handleSubmitTabRelease(message, sender);
  if (isCaptureRequestMessage(message)) return handleCaptureRequest(message, sender);
  if (isCaptureCancelMessage(message)) return handleCaptureCancel(message, sender);
  if (isCaptureQueryMessage(message)) return handleCaptureQuery(sender);
  if (isCaptureResultMessage(message)) return handleCaptureResult(message, sender);
  if (isStatusPageRequest(message)) return handleStatusPageRequest(message, sender);
  if (isStatusCaptureQuery(message)) return handleStatusCaptureQuery(sender);
  if (isStatusCaptureResult(message)) return handleStatusCaptureResult(message, sender);
  return null;
}
