/**
 * Editor colors for the dark and light themes (docs/design/ide-spec.md §2 and §9). The
 * editor switches between them through a Compartment, so the document, cursor and undo
 * history stay as they are.
 */
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import type { Theme } from '@/shared/theme';

const MONO = 'Hack, Menlo, Monaco, Consolas, monospace';

/** Font and spacing, the same in both themes. */
export const editorBase = EditorView.theme({
  '&': { height: '100%' },
  '.cm-scroller': { fontFamily: MONO, fontSize: '16px', lineHeight: '22.4px' },
  '.cm-content': { padding: '4px 0' },
  '.cm-gutters': { border: 'none' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
    borderRadius: '2px',
    outline: 'none',
  },
  '.cm-vim-panel': { fontFamily: MONO },
});

interface RoleColors {
  type: string;
  call: string;
  preprocessor: string;
  constant: string;
}

export const DARK_ROLES: RoleColors = {
  type: '#70c0b1',
  call: '#7aa6da',
  preprocessor: '#c38fe5',
  constant: '#a16a94',
};
export const LIGHT_ROLES: RoleColors = {
  type: '#008855',
  call: '#3300aa',
  preprocessor: '#9c27b0',
  constant: '#221199',
};

/**
 * Types, calls, preprocessor lines and escapes (ADR-0018). A more specific rule, such as a
 * function definition's name, still wins over the call colour.
 */
function roleRules(c: RoleColors) {
  return [
    {
      tag: [
        t.typeName,
        t.standard(t.typeName),
        t.className,
        t.definition(t.className),
        t.namespace,
      ],
      color: c.type,
    },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: c.call },
    { tag: [t.processingInstruction, t.special(t.name), t.macroName], color: c.preprocessor },
    { tag: t.escape, color: c.constant },
  ];
}

/** Colours of the semantic layer's marks (semantic-highlight.ts). */
function roleMarks(c: RoleColors) {
  return {
    '.cm-sem-type': { color: c.type },
    '.cm-sem-call': { color: c.call },
    '.cm-sem-constant': { color: c.constant },
  };
}

const darkTheme = EditorView.theme(
  {
    '&': { color: '#eaeaea', backgroundColor: 'transparent' },
    '.cm-content': { caretColor: '#cdd7e0' },
    '.cm-cursor, .cm-dropCursor': { borderLeft: '1px solid #cdd7e0' },
    '.cm-gutters': { backgroundColor: 'transparent', color: '#44576c' },
    '.cm-activeLine': { backgroundColor: '#202b3d' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#98a8b9' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: '#44576c !important',
    },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: '#44576c',
      color: '#ffffff',
    },
    '.cm-panels': { backgroundColor: '#202b3d', color: '#eaeaea' },
    ...roleMarks(DARK_ROLES),
  },
  { dark: true },
);

export const darkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: '#c38fe5' },
  { tag: [t.string, t.special(t.string), t.regexp], color: '#e7c547' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#a16a94' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#d27b53' },
  { tag: t.function(t.definition(t.variableName)), color: '#ffeb3b' },
  { tag: t.definition(t.variableName), color: '#4caf50' },
  { tag: [t.local(t.variableName), t.special(t.variableName)], color: '#7aa6da' },
  { tag: [t.propertyName, t.attributeName], color: '#99cc99' },
  { tag: t.tagName, color: '#d54e53' },
  { tag: [t.operator, t.meta, t.standard(t.variableName)], color: '#eaeaea' },
  ...roleRules(DARK_ROLES),
]);

const lightTheme = EditorView.theme(
  {
    '&': { color: '#000000', backgroundColor: '#ffffff' },
    '.cm-content': { caretColor: '#000000' },
    '.cm-cursor, .cm-dropCursor': { borderLeft: '1px solid #000000' },
    '.cm-gutters': { backgroundColor: 'transparent', color: '#98a8b9' },
    '.cm-activeLine': { backgroundColor: '#f4f4f8' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#44576c' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: '#d7e2eb !important',
    },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: '#d7e2eb',
      color: '#000000',
    },
    '.cm-panels': { backgroundColor: '#f7f7fb', color: '#263747' },
    ...roleMarks(LIGHT_ROLES),
  },
  { dark: false },
);

/** Measured: keyword, function/definition name, string. The rest: CodeMirror's classic light colors. */
export const lightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: '#9c27b0' },
  { tag: [t.string, t.special(t.string), t.regexp], color: '#2a00ff' },
  { tag: t.number, color: '#116644' },
  { tag: [t.bool, t.null, t.atom], color: '#221199' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#aa5500' },
  {
    tag: [t.function(t.definition(t.variableName)), t.definition(t.variableName)],
    color: '#0000ff',
  },
  { tag: [t.local(t.variableName), t.special(t.variableName)], color: '#0055aa' },
  { tag: [t.propertyName, t.attributeName], color: '#000000' },
  { tag: t.tagName, color: '#117700' },
  { tag: [t.operator, t.meta, t.standard(t.variableName), t.variableName], color: '#000000' },
  ...roleRules(LIGHT_ROLES),
]);

export function editorTheme(theme: Theme): Extension {
  return theme === 'light'
    ? [lightTheme, syntaxHighlighting(lightHighlight)]
    : [darkTheme, syntaxHighlighting(darkHighlight)];
}
