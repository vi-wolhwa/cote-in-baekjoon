/**
 * Builds the program that runs and is submitted in solution-function mode: the user's code
 * with the glue code after it (and, for C++/Java, a few lines before it). Glue comes only
 * from these fixed templates, never from AI output (ADR-0006).
 */
import type { EngineId } from '@/shared/languages';
import type { Format } from './dsl';
import { glueLanguage, type GlueId } from './glue';
import { makePlan } from './glue/plan';

export interface Program {
  /** The whole source to run or submit. */
  source: string;
  /** Lines added before the user's code. */
  prefixLines: number;
  /** Lines of the user's code. */
  userLines: number;
  /** Lines dropped from the top of the user's code (an old starter note, #264). */
  skippedLines: number;
}

/** The note old starter code began with (#264): never run or submitted. */
const STARTER_NOTE = /^\/\/ 자동 포함: [^\n]*\n(?:[ \t]*\n)?/;

export function buildProgram(glue: GlueId, format: Format, code: string): Program {
  const language = glueLanguage(glue);
  const plan = makePlan(format);
  const prefix = language.prefix;
  const text = code.replace(/\r\n?/g, '\n');
  const note = STARTER_NOTE.exec(text)?.[0] ?? '';
  // Trailing blank lines dropped, so the glue always follows after exactly two blank lines.
  let user = `${text.slice(note.length).replace(/\s+$/, '')}\n`;
  if (language.user) user = language.user(user);
  // A blank line between the added includes and the user's code.
  const head = prefix ? `${prefix}\n` : '';
  return {
    source: `${head}${user}\n\n${language.glue(plan, format.ret)}`,
    prefixLines: head.split('\n').length - 1,
    userLines: user.split('\n').length - 1,
    skippedLines: note.split('\n').length - 1,
  };
}

export const GLUE_INPUT_MESSAGE =
  '입출력 코드에서 오류: 형식이 예제와 맞지 않을 수 있어요. 입출력 형식을 확인해 주세요.';
export const NO_SOLUTION_MESSAGE =
  'solution 함수가 없어요. 시작 코드처럼 solution 함수를 만들어 주세요.';
export const GLUE_COMPILE_NOTE =
  '입출력 코드에서 오류가 났어요. solution 함수의 이름, 매개변수, 반환 타입이 입출력 형식과 맞는지 확인해 주세요.';

/** Where a line of the program came from. */
function locate(program: Program, line: number): { user: number } | 'glue' {
  const user = line - program.prefixLines;
  if (user >= 1 && user <= program.userLines) return { user: user + program.skippedLines };
  return 'glue';
}

/**
 * Rewrites compiler and runtime messages so line numbers point at the user's code. Lines in
 * the glue lose their number and add a Korean note. Returns the text and whether glue was hit.
 */
export function mapLines(
  engine: EngineId,
  program: Program,
  text: string,
): { text: string; glue: boolean } {
  let glue = false;
  const fix = (n: string, user: (k: number) => string, inGlue: string) => {
    const at = locate(program, Number(n));
    if (at === 'glue') {
      glue = true;
      return inGlue;
    }
    return user(at.user);
  };
  let out = text;
  if (engine === 'cpp') {
    out = out
      // C and C++ both compile with clang: solution.c or solution.cpp.
      .replace(/solution\.(cpp|c):(\d+):(\d+):/g, (_, ext: string, n: string, col: string) =>
        fix(n, (k) => `solution.${ext}:${k}:${col}:`, `solution.${ext}(입출력 코드):`),
      )
      .replace(/^(\s*)(\d+)( \| )/gm, (_, sp: string, n: string, bar: string) =>
        fix(
          n,
          (k) => `${sp}${String(k).padStart(n.length)}${bar}`,
          `${sp}${' '.repeat(n.length)}${bar}`,
        ),
      );
  } else if (engine === 'java') {
    out = out.replace(/Main\.java:(\d+):/g, (_, n: string) =>
      fix(n, (k) => `Solution.java:${k}:`, 'Solution.java(입출력 코드):'),
    );
  } else if (engine === 'python') {
    let last: 'user' | 'glue' | undefined;
    out = out.replace(/File "solution\.py", line (\d+)/g, (_, n: string) => {
      const at = locate(program, Number(n));
      last = at === 'glue' ? 'glue' : 'user';
      return at === 'glue'
        ? 'File "solution.py" (입출력 코드)'
        : `File "solution.py", line ${at.user}`;
    });
    // Only the innermost frame says where the error happened.
    glue = last === 'glue';
  }
  return { text: out, glue };
}

export interface RunText {
  compileError?: string;
  error?: string;
  stderr: string;
}

/** Applies mapLines and the glue's own error markers to one run's messages. */
export function mapRunMessages(engine: EngineId, program: Program, run: RunText): RunText {
  const all = `${run.compileError ?? ''}\n${run.error ?? ''}\n${run.stderr}`;
  if (all.includes('__cib_nosolution')) return { error: NO_SOLUTION_MESSAGE, stderr: '' };
  if (all.includes('__cib_input')) return { error: GLUE_INPUT_MESSAGE, stderr: '' };
  const out: RunText = { stderr: run.stderr };
  if (run.compileError !== undefined) {
    const m = mapLines(engine, program, run.compileError);
    out.compileError = m.glue ? `${m.text}\n\n${GLUE_COMPILE_NOTE}` : m.text;
  }
  if (run.error !== undefined) out.error = mapLines(engine, program, run.error).text;
  const s = mapLines(engine, program, run.stderr);
  out.stderr = s.glue && engine === 'python' ? `${s.text}\n${GLUE_COMPILE_NOTE}` : s.text;
  return out;
}
