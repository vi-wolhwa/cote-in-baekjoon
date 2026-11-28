/**
 * Name lists and rules for names the parsers cannot tell apart from plain variables
 * (ADR-0018): built-in objects (`Math`, `int`, `cin`), constants (`Infinity`, `nil`),
 * built-in functions (`puts`, `len`) and, in the CodeMirror 5 modes, calls and type names.
 * Pure functions over a syntax tree, so tests can run them without an editor view.
 */
import type { syntaxTree } from '@codemirror/language';
import type { SyntaxId } from '@/shared/languages';

type Tree = ReturnType<typeof syntaxTree>;

export type Role = 'type' | 'call' | 'constant';

export type Family =
  'js' | 'py' | 'cpp' | 'java' | 'kotlin' | 'rust' | 'go' | 'swift' | 'csharp' | 'ruby';

const words = (s: string): ReadonlySet<string> => new Set(s.split(' '));

/** Built-in objects and classes → type colour. */
const OBJECTS: Partial<Record<Family, ReadonlySet<string>>> = {
  js: words(
    'Math console JSON Number String Array Object Map Set WeakMap WeakSet BigInt Symbol Date RegExp Promise Boolean Error process globalThis',
  ),
  py: words('int str float list dict set tuple bool bytes object frozenset complex'),
  cpp: words('std cin cout cerr endl'),
};

/** Built-in constants → constant colour. */
const CONSTANTS: Partial<Record<Family, ReadonlySet<string>>> = {
  js: words('Infinity NaN undefined'),
  go: words('nil iota'),
};

/** Built-in functions → call colour. */
const FUNCTIONS: Partial<Record<Family, ReadonlySet<string>>> = {
  ruby: words('puts gets print p require'),
  go: words('len cap make append copy delete panic new max min print println'),
};

/** Submit-only languages on CodeMirror 5 modes: `name(` is a call. */
const STREAM: ReadonlySet<Family> = new Set(['kotlin', 'rust', 'go', 'swift', 'csharp', 'ruby']);
/** Languages where a capitalised name (`Integer`, `Console`) is a type. */
const CAPITALISED_TYPES: ReadonlySet<Family> = new Set([
  'java',
  'kotlin',
  'rust',
  'swift',
  'csharp',
]);
const TYPE_NAME = /^[A-Z][a-z]\w*$/;

/** Leaf node names that hold a plain name in the Lezer grammars and the CodeMirror 5 modes. */
const NAME_NODES: ReadonlySet<string> = new Set([
  'VariableName',
  'Identifier',
  'variableName',
  'variable',
  'atom',
  'builtin',
  'standard',
]);

export function familyOf(syntax: SyntaxId): Family {
  switch (syntax) {
    case 'javascript':
    case 'typescript':
      return 'js';
    case 'python':
      return 'py';
    case 'c':
    case 'cpp':
      return 'cpp';
    default:
      return syntax;
  }
}

/**
 * The role of `word` in `family`, given the character just before it and the text right
 * after it (the call rule looks for `(` after optional spaces). Null: leave the parser's colour.
 */
export function roleOf(family: Family, word: string, before: string, after: string): Role | null {
  const member = before === '.';
  if (!member && OBJECTS[family]?.has(word)) return 'type';
  if (CONSTANTS[family]?.has(word)) return 'constant';
  if (!member && FUNCTIONS[family]?.has(word)) return 'call';
  if (STREAM.has(family) && /^[ \t]*\(/.test(after)) return 'call';
  if (CAPITALISED_TYPES.has(family) && !member && TYPE_NAME.test(word)) return 'type';
  return null;
}

export interface RoleRange {
  from: number;
  to: number;
  role: Role;
}

interface TextSource {
  readonly length: number;
  sliceString(from: number, to?: number): string;
}

/** How far past a name the call rule looks for `(`. */
const LOOKAHEAD = 32;

/** Roles of the name tokens of `tree` between `from` and `to`, in document order. */
export function collectRoles(
  tree: Tree,
  doc: TextSource,
  family: Family,
  from = 0,
  to = doc.length,
): RoleRange[] {
  const out: RoleRange[] = [];
  tree.iterate({
    from,
    to,
    enter(n) {
      if (!NAME_NODES.has(n.name) || n.node.firstChild) return;
      const word = doc.sliceString(n.from, n.to);
      const before = n.from > 0 ? doc.sliceString(n.from - 1, n.from) : '';
      const after = doc.sliceString(n.to, Math.min(doc.length, n.to + LOOKAHEAD));
      const role = roleOf(family, word, before, after);
      if (role) out.push({ from: n.from, to: n.to, role });
    },
  });
  return out;
}
