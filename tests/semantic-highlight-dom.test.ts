// @vitest-environment happy-dom
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { languageExtension } from '@/ide/editor';
import { DARK_ROLES, editorBase, editorTheme, LIGHT_ROLES } from '@/ide/editor-theme';

let view: EditorView | undefined;
afterEach(() => {
  view?.destroy();
  view = undefined;
  document.body.innerHTML = '';
});

/** Mounts the read-only code view's setup: language first, theme after (CodeView.tsx). */
function mount(doc: string, theme: 'dark' | 'light') {
  const parent = document.createElement('div');
  document.body.append(parent);
  view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [languageExtension('javascript'), editorBase, editorTheme(theme)],
    }),
  });
  return view;
}

const cssText = () =>
  [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n') +
  [...(document.adoptedStyleSheets ?? [])]
    .flatMap((sheet) => [...sheet.cssRules].map((r) => r.cssText))
    .join('\n');

describe('semantic marks in the DOM', () => {
  it.each([
    ['dark', DARK_ROLES],
    ['light', LIGHT_ROLES],
  ] as const)('draw inside the syntax highlighter span (%s)', (theme, roles) => {
    const v = mount('console.log(Number(Math.max(1, Infinity)));', theme);
    const type = [...v.contentDOM.querySelectorAll('.cm-sem-type')].map((e) => e.textContent);
    expect(type).toEqual(['console', 'Number', 'Math']);
    expect(v.contentDOM.querySelector('.cm-sem-constant')?.textContent).toBe('Infinity');

    // The semantic span is the innermost element around the name, so its own colour rule
    // applies; the highlighter's span (if any) is outside and only gives an inherited colour.
    for (const el of v.contentDOM.querySelectorAll('.cm-sem-type, .cm-sem-constant'))
      expect(el.children.length).toBe(0);

    // `Number(` is a call to the parser: the highlighter's call span wraps the type mark.
    const number = v.contentDOM.querySelectorAll('.cm-sem-type')[1];
    const outer = number?.parentElement;
    if (!number || !outer) throw new Error('no Number mark');
    expect(outer.classList.contains('cm-line')).toBe(false);
    expect(outer.textContent).toBe('Number');
    // The cascade gives the name the type colour, not the call colour of the outer span.
    expect(getComputedStyle(outer).color).toBe(roles.call);
    expect(getComputedStyle(number).color).toBe(roles.type);

    // The theme carries the mark colours.
    const css = cssText();
    expect(css).toMatch(new RegExp(`\\.cm-sem-type\\s*\\{\\s*color:\\s*${roles.type}`));
    expect(css).toMatch(new RegExp(`\\.cm-sem-constant\\s*\\{\\s*color:\\s*${roles.constant}`));
  });
});
