import { cppLanguage } from '@codemirror/lang-cpp';
import { javaLanguage } from '@codemirror/lang-java';
import { javascriptLanguage, typescriptLanguage } from '@codemirror/lang-javascript';
import { pythonLanguage } from '@codemirror/lang-python';
import { type HighlightStyle, type Language, StreamLanguage } from '@codemirror/language';
import { csharp, kotlin } from '@codemirror/legacy-modes/mode/clike';
import { go } from '@codemirror/legacy-modes/mode/go';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { rust } from '@codemirror/legacy-modes/mode/rust';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { Text } from '@codemirror/state';
import { highlightTree } from '@lezer/highlight';
import { describe, expect, it } from 'vitest';
import { DARK_ROLES, darkHighlight, LIGHT_ROLES, lightHighlight } from '@/ide/editor-theme';
import { collectRoles, type Family, familyOf, roleOf } from '@/ide/semantic-rules';

type Colors = typeof DARK_ROLES;

/**
 * The colour each token ends up with: the highlighter's class colour, then the semantic
 * layer's colour on top (its marks are drawn inside, see semantic-highlight-dom.test.ts).
 */
function render(
  code: string,
  language: Language,
  family: Family,
  style: HighlightStyle,
  c: Colors,
) {
  const css = new Map<string, string>();
  for (const m of style.module?.getRules().matchAll(/\.(\S+) \{color: (#\w+)/g) ?? [])
    if (m[1] && m[2]) css.set(m[1], m[2]);
  const tree = language.parser.parse(code);
  const at = new Map<number, string | undefined>();
  highlightTree(tree, style, (from, _to, cls) => {
    at.set(
      from,
      cls
        .split(' ')
        .map((k) => css.get(k))
        .filter(Boolean)
        .pop(),
    );
  });
  const role = { type: c.type, call: c.call, constant: c.constant };
  for (const r of collectRoles(tree, Text.of(code.split('\n')), family))
    at.set(r.from, role[r.role]);
  /** Colour of the `nth` whole-word occurrence of `word`. */
  return (word: string, nth = 0) => {
    const re = new RegExp(`(?<![\\w#])${word.replace(/[#.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'g');
    const found = [...code.matchAll(re)][nth];
    if (!found) throw new Error(`no ${word} #${nth}`);
    return at.get(found.index);
  };
}

const stream = (mode: Parameters<typeof StreamLanguage.define>[0]) => StreamLanguage.define(mode);

const JS = `const n = Number(input[0]);
let best = -Infinity;
function solve(a) { return Math.max(best, a); }
console.log(solve(n), JSON.stringify([]), undefined, NaN, "a\\n");
obj.Math = 1;`;

const PY = `import sys
def solve(arr):
    return max(arr)
n = int(input())
print(solve([n]), str(n), "x\\n")`;

const JAVA = `import java.io.*;
public class Main {
    public static void main(String[] args) throws IOException {
        int n = Integer.parseInt(br.readLine());
        System.out.println(n);
    }
    static String solve(int n) { return String.valueOf(n); }
}`;

const CPP = `#include <bits/stdc++.h>
using namespace std;
vector<int> solve(int n) { return vector<int>(n); }
int main() {
    int n;
    std::cin >> n;
    cin.tie(nullptr);
    cout << solve(n).size() << endl;
}`;

const CSHARP = `using System;
class Program {
    static void Main() {
        int n = int.Parse(Console.ReadLine());
        Console.WriteLine(Math.Max(n, 1));
    }
}`;

const GO = `package main
import "fmt"
func main() {
    arr := make([]int, 3)
    var p *int = nil
    fmt.Println(len(arr), max(1, 2), p)
}`;

const RUBY = `n = gets.to_i
puts [n, 1].max
x.puts`;

const KOTLIN = `fun main() {
    val br = BufferedReader(InputStreamReader(System.\`in\`))
    println(maxOf(1, 2) + Math.abs(-1))
}`;

describe('semantic rules', () => {
  it('maps every syntax to a family', () => {
    expect(familyOf('typescript')).toBe('js');
    expect(familyOf('python')).toBe('py');
    expect(familyOf('c')).toBe('cpp');
    expect(familyOf('kotlin')).toBe('kotlin');
  });

  it('skips built-in objects and functions used as members', () => {
    expect(roleOf('js', 'Math', ' ', '.max')).toBe('type');
    expect(roleOf('js', 'Math', '.', ' = 1')).toBeNull();
    expect(roleOf('ruby', 'puts', '.', '')).toBeNull();
    expect(roleOf('go', 'nil', ' ', '')).toBe('constant');
    expect(roleOf('kotlin', 'foo', '.', ' (1)')).toBe('call');
    expect(roleOf('java', 'Integer', '.', '')).toBeNull();
    expect(roleOf('java', 'MAX', ' ', '')).toBeNull();
  });
});

describe.each([
  ['dark', darkHighlight, DARK_ROLES],
  ['light', lightHighlight, LIGHT_ROLES],
] as const)('%s theme colours', (_name, style, c) => {
  it('JavaScript / TypeScript', () => {
    const color = render(JS, javascriptLanguage, 'js', style, c);
    expect(color('Number')).toBe(c.type);
    expect(color('Math')).toBe(c.type);
    expect(color('console')).toBe(c.type);
    expect(color('JSON')).toBe(c.type);
    expect(color('max')).toBe(c.call);
    expect(color('log')).toBe(c.call);
    expect(color('solve', 1)).toBe(c.call);
    expect(color('Infinity')).toBe(c.constant);
    expect(color('undefined')).toBe(c.constant);
    expect(color('Math', 1)).not.toBe(c.type); // obj.Math is a property
    // A function definition keeps its own colour.
    expect(color('solve')).toBe(style === darkHighlight ? '#ffeb3b' : '#0000ff');
    const ts = render('type G = Array<number>;\nMath.min(1);', typescriptLanguage, 'js', style, c);
    expect(ts('Array')).toBe(c.type);
    expect(ts('Math')).toBe(c.type);
  });

  it('Python', () => {
    const color = render(PY, pythonLanguage, 'py', style, c);
    expect(color('print')).toBe(c.call);
    expect(color('max')).toBe(c.call);
    expect(color('int')).toBe(c.type);
    expect(color('str')).toBe(c.type);
    expect(color('solve')).toBe(style === darkHighlight ? '#ffeb3b' : '#0000ff');
  });

  it('Java', () => {
    const color = render(JAVA, javaLanguage, 'java', style, c);
    expect(color('System')).toBe(c.type);
    expect(color('Integer')).toBe(c.type);
    expect(color('String')).toBe(c.type);
    expect(color('parseInt')).toBe(c.call);
    expect(color('println')).toBe(c.call);
  });

  it('C / C++', () => {
    const color = render(CPP, cppLanguage, 'cpp', style, c);
    expect(color('#include')).toBe(c.preprocessor);
    expect(color('vector')).toBe(c.type);
    expect(color('std', 1)).toBe(c.type);
    expect(color('cin')).toBe(c.type);
    expect(color('cout')).toBe(c.type);
    expect(color('endl')).toBe(c.type);
    expect(color('tie')).toBe(c.call);
    expect(color('solve', 1)).toBe(c.call);
    const cc = render(
      '#define MAX 10\nint main() { printf("%d\\n", 1); }',
      cppLanguage,
      'cpp',
      style,
      c,
    );
    expect(cc('#define')).toBe(c.preprocessor);
    expect(cc('printf')).toBe(c.call);
  });

  it('C#', () => {
    const color = render(CSHARP, stream(csharp), 'csharp', style, c);
    expect(color('Console')).toBe(c.type);
    expect(color('WriteLine')).toBe(c.call);
    expect(color('Math')).toBe(c.type);
  });

  it('Go', () => {
    const color = render(GO, stream(go), 'go', style, c);
    expect(color('len')).toBe(c.call);
    expect(color('make')).toBe(c.call);
    expect(color('Println')).toBe(c.call);
    expect(color('nil')).toBe(c.constant);
  });

  it('Ruby', () => {
    const color = render(RUBY, stream(ruby), 'ruby', style, c);
    expect(color('puts')).toBe(c.call);
    expect(color('puts', 1)).not.toBe(c.call); // x.puts is a method on x
  });

  it('Kotlin, Rust, Swift', () => {
    const kt = render(KOTLIN, stream(kotlin), 'kotlin', style, c);
    expect(kt('BufferedReader')).toBe(c.call); // a constructor call is a call
    expect(kt('System')).toBe(c.type);
    expect(kt('maxOf')).toBe(c.call);
    const rs = render('let s = String::new();\nprintln!("{}", s);', stream(rust), 'rust', style, c);
    expect(rs('String')).toBe(c.type);
    const sw = render('let n = Int(readLine()!)!', stream(swift), 'swift', style, c);
    expect(sw('readLine')).toBe(c.call);
  });
});
