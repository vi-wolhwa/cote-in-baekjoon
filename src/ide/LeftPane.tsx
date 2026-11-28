/**
 * Left pane of the practice IDE: '문제 설명' and '제출 기록' tabs (ide-spec §7, §7.3). The
 * statement stays mounted while the history shows, so its translation and math survive.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Problem } from '@/boj/problem';
import type { LanguageId } from '@/shared/languages';
import type { Theme } from '@/shared/theme';
import type { Format } from '@/solution/dsl';
import { HistoryPane } from './history/HistoryPane';
import type { LoadableCode } from './history/useHistoryLoad';
import { ProblemPane } from './ProblemPane';

type Tab = 'problem' | 'history';

export function LeftPane(props: {
  problem: Problem;
  format: Format | undefined;
  /** For the code view of 제출 기록. */
  theme: Theme;
  /** The editor's language, for the history's '현재 언어' filter. */
  language: LanguageId;
  onLoad: (code: LoadableCode) => void;
  /** Changes when a submission made here is accepted (submit.tsx acceptedKey). */
  acceptedKey?: number | undefined;
}) {
  const [tab, setTab] = useState<Tab>('problem');
  // The demo problem (id 0) has nothing to submit, so no history either.
  const history = props.problem.id > 0;
  // 맞았습니다: show it in 제출 기록 (내 제출 opens first) (product owner 2026-11-29, #241).
  useEffect(() => {
    if (props.acceptedKey !== undefined && history) setTab('history');
  }, [props.acceptedKey, history]);
  return (
    <div class="left-pane">
      <div class="output-tabs left-tabs" role="tablist" aria-label="문제 영역">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'problem'}
          onClick={() => setTab('problem')}
        >
          문제 설명
        </button>
        {history && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
          >
            제출 기록
          </button>
        )}
      </div>
      <div class="left-body" role="tabpanel" hidden={tab !== 'problem'}>
        <ProblemPane problem={props.problem} format={props.format} label={false} />
      </div>
      {history && tab === 'history' && (
        <div class="left-body" role="tabpanel">
          <HistoryPane
            problemId={props.problem.id}
            language={props.language}
            theme={props.theme}
            onLoad={props.onLoad}
          />
        </div>
      )}
    </div>
  );
}
