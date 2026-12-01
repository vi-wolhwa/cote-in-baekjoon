/**
 * Right sidebar (docs/design/ide-spec.md §10): 새 소식 at the top (#276), then the theme
 * switch (one click, no dialog) and the timer, 12px apart with no divider. Extension-wide
 * links (도움말, 문제 신고) live in the top bar.
 */
import type { Theme } from '@/shared/theme';
import { MoonIcon, SunIcon } from './icons';
import { NewsTool } from './NewsTool';
import { TimerTool } from './TimerTool';

interface Props {
  problemId: number;
  theme: Theme;
  onTheme: (theme: Theme) => void;
}

export function Sidebar({ problemId, theme, onTheme }: Props) {
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'light' ? '라이트 테마로 바꾸기' : '다크 테마로 바꾸기';
  return (
    <aside class="sidebar" aria-label="도구">
      <NewsTool />
      <button
        type="button"
        class="sidebar-button"
        title={label}
        aria-label={label}
        data-testid="theme-toggle"
        onClick={() => onTheme(next)}
      >
        {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
      </button>
      <TimerTool problemId={problemId} />
    </aside>
  );
}
