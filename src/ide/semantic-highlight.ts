/**
 * Semantic colour layer (ADR-0018): marks the names `collectRoles` finds in the visible
 * ranges with `cm-sem-type`, `cm-sem-call` or `cm-sem-constant`. The colours are in the
 * editor themes (editor-theme.ts).
 *
 * The plugin has high precedence, so CodeMirror draws its marks inside the syntax
 * highlighter's spans and the semantic colour wins.
 */
import { syntaxTree } from '@codemirror/language';
import { type Extension, Prec, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import type { SyntaxId } from '@/shared/languages';
import { collectRoles, type Family, familyOf, type Role } from './semantic-rules';

const MARKS: Record<Role, Decoration> = {
  type: Decoration.mark({ class: 'cm-sem-type' }),
  call: Decoration.mark({ class: 'cm-sem-call' }),
  constant: Decoration.mark({ class: 'cm-sem-constant' }),
};

function build(view: EditorView, family: Family): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const tree = syntaxTree(view.state);
  let end = -1;
  for (const { from, to } of view.visibleRanges)
    for (const r of collectRoles(tree, view.state.doc, family, from, to)) {
      if (r.from < end) continue; // a name across two visible ranges, already added
      builder.add(r.from, r.to, MARKS[r.role]);
      end = r.to;
    }
  return builder.finish();
}

export function semanticHighlight(syntax: SyntaxId): Extension {
  const family = familyOf(syntax);
  return Prec.high(
    ViewPlugin.fromClass(
      class {
        decorations: DecorationSet;
        constructor(view: EditorView) {
          this.decorations = build(view, family);
        }
        update(u: ViewUpdate) {
          if (u.docChanged || u.viewportChanged || syntaxTree(u.startState) !== syntaxTree(u.state))
            this.decorations = build(u.view, family);
        }
      },
      { decorations: (p) => p.decorations },
    ),
  );
}
