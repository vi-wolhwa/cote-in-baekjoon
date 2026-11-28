import { describe, expect, it } from 'vitest';
import { acceptedKey } from '@/ide/submit';
import type { SubmitView } from '@/shared/submit-tab';
import type { JudgeResult } from '@/shared/submission';

const judge = (over: Partial<JudgeResult>): JudgeResult => ({
  problemId: 1000,
  solutionId: 5004,
  status: 'done',
  resultText: '맞았습니다!!',
  resultCode: 'ac',
  updatedAt: 1,
  ...over,
});
const done = (over: Partial<JudgeResult> = {}): SubmitView => ({
  kind: 'done',
  judge: judge(over),
});

describe('acceptedKey (#241)', () => {
  it('is the submission id once a submission made here is accepted', () => {
    expect(acceptedKey(done(), true)).toBe(5004);
    expect(acceptedKey(done({ solutionId: undefined, updatedAt: 42 }), true)).toBe(42);
  });

  it('is nothing for other results, unfinished judging or a result stored before opening', () => {
    expect(acceptedKey(done({ resultCode: 'wa', resultText: '틀렸습니다' }), true)).toBeUndefined();
    expect(
      acceptedKey({ kind: 'judging', judge: judge({ status: 'judging' }) }, true),
    ).toBeUndefined();
    expect(acceptedKey(done(), false)).toBeUndefined();
  });
});
