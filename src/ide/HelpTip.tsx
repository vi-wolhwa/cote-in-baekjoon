/**
 * The app's common help icon (#263): a small circled "?" whose tooltip, in our own style,
 * appears at once under the icon (not at the pointer) on hover or keyboard focus.
 * Styles: src/entrypoints/ide/help-tip.css.
 */
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

interface Props {
  /** Tooltip content. */
  children: ComponentChildren;
  /** The tooltip's edge lined up with the icon: 'end' grows left, 'start' grows right. */
  align?: 'start' | 'end';
  /** Read out with the icon ("도움말" by default). */
  label?: string;
  class?: string;
}

export function HelpTip({ children, align = 'end', label = '도움말', class: extra }: Props) {
  const id = useId();
  return (
    <span class={`help-tip is-${align}${extra ? ` ${extra}` : ''}`}>
      <button type="button" class="help-tip-icon" aria-label={label} aria-describedby={id}>
        ?
      </button>
      <span class="help-tip-box" role="tooltip" id={id}>
        {children}
      </span>
    </span>
  );
}
