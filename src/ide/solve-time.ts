/**
 * The solve time comment (#263, ADR-0019): when the user turned it on, the code sent to
 * Baekjoon starts with "// 풀이 시간: 00:25:13", the stopwatch or timer's whole counted time
 * at the moment of submitting. The editor's code never changes.
 */
import type { LanguageId } from '@/shared/languages';
import * as store from './storage';
import { elapsed } from './timer';

const LABEL = '풀이 시간';
/** A solve time line this added before (a submission loaded back into the editor). */
const OLD_LINE = /^(?:\/\/|#) 풀이 시간: \d+:\d\d:\d\d[ \t]*$/;
/** Lines that must stay first: a shebang, a Python coding line, Ruby magic comments. */
const MAGIC =
  /^#(?:!|.*coding[:=]|\s*(?:frozen_string_literal|encoding|warn_indent|shareable_constant_value):)/;

const HASH_COMMENT: ReadonlySet<LanguageId> = new Set(['python3', 'pypy3', 'ruby']);

/** "00:25:13": hours always shown, two digits at least. */
export function formatSolveTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

/**
 * `code` with the solve time comment at the top, then a blank line: under a shebang or magic
 * comments that must come first, and in place of a solve time line already there.
 */
export function withSolveTime(code: string, language: LanguageId, ms: number): string {
  const lines = code.replace(/\r\n?/g, '\n').split('\n');
  const hash = HASH_COMMENT.has(language);
  const head: string[] = [];
  // Only Python and Ruby have such lines (`#include` in C is not one).
  while (hash && head.length < 3 && MAGIC.test(lines[head.length] ?? '')) {
    head.push(lines[head.length] ?? '');
  }
  let rest = lines.slice(head.length);
  if (OLD_LINE.test(rest[0] ?? '')) rest = rest.slice(1);
  while (rest.length > 0 && (rest[0] ?? '').trim() === '') rest = rest.slice(1);
  const mark = hash ? '#' : '//';
  const line = `${mark} ${LABEL}: ${formatSolveTime(ms)}`;
  return [...head, line, '', ...rest].join('\n');
}

/**
 * The code to submit: stamped when the comment is on and the stopwatch or timer of this
 * problem has counted something; otherwise as it is.
 */
export async function stampSolveTime(
  problemId: number,
  language: LanguageId,
  code: string,
  now = Date.now(),
): Promise<string> {
  try {
    if (!(await store.loadTimeComment())) return code;
    const timer = await store.loadTimer(problemId);
    const ms = timer ? elapsed(timer, now) : 0;
    return ms >= 1000 ? withSolveTime(code, language, ms) : code;
  } catch {
    return code;
  }
}
