import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { formatSolveTime, stampSolveTime, withSolveTime } from '@/ide/solve-time';
import { saveTimeComment, saveTimer } from '@/ide/storage';
import { initialTimer, pause, start } from '@/ide/timer';

const T = 25 * 60_000 + 13_000;

describe('solve time comment (#263)', () => {
  it('formats hours, minutes and seconds with two digits', () => {
    expect(formatSolveTime(T)).toBe('00:25:13');
    expect(formatSolveTime(10 * 3_600_000 + 1_999)).toBe('10:00:01');
    expect(formatSolveTime(-5)).toBe('00:00:00');
  });

  it('goes on top with a blank line, in the language comment style', () => {
    expect(withSolveTime('int main() {}\n', 'cpp17', T)).toBe(
      '// 풀이 시간: 00:25:13\n\nint main() {}\n',
    );
    expect(withSolveTime('print(1)', 'python3', T)).toBe('# 풀이 시간: 00:25:13\n\nprint(1)');
    expect(withSolveTime('puts 1', 'ruby', T)).toBe('# 풀이 시간: 00:25:13\n\nputs 1');
  });

  it('above the includes the solution mode adds, which keep their own blank line', () => {
    const program = '#include <bits/stdc++.h>\nusing namespace std;\n\nint solution() {}\n';
    expect(withSolveTime(program, 'cpp17', T)).toBe(
      '// 풀이 시간: 00:25:13\n\n#include <bits/stdc++.h>\nusing namespace std;\n\nint solution() {}\n',
    );
  });

  it('stays under a shebang, a coding line and Ruby magic comments', () => {
    expect(
      withSolveTime('#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\nx = 1', 'python3', T),
    ).toBe('#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\n# 풀이 시간: 00:25:13\n\nx = 1');
    expect(withSolveTime('# frozen_string_literal: true\nputs 1', 'ruby', T)).toBe(
      '# frozen_string_literal: true\n# 풀이 시간: 00:25:13\n\nputs 1',
    );
  });

  it('replaces a solve time line already there (a submission loaded back)', () => {
    const old = '// 풀이 시간: 00:10:00\n\n\nint main() {}';
    expect(withSolveTime(old, 'java11', T)).toBe('// 풀이 시간: 00:25:13\n\nint main() {}');
    expect(withSolveTime('a\r\nb', 'go', T)).toBe('// 풀이 시간: 00:25:13\n\na\nb');
  });
});

describe('stampSolveTime', () => {
  beforeEach(() => fakeBrowser.reset());
  const T0 = 1_800_000_000_000;

  it('leaves the code alone while the comment is off (the default)', async () => {
    await saveTimer(1000, pause(start(initialTimer(), T0), T0 + T));
    expect(await stampSolveTime(1000, 'cpp17', 'x', T0 + T)).toBe('x');
  });

  it('uses the time counted at the moment of submitting, also while it runs', async () => {
    await saveTimeComment(true);
    await saveTimer(1000, start(initialTimer(), T0));
    expect(await stampSolveTime(1000, 'cpp17', 'x', T0 + T)).toBe('// 풀이 시간: 00:25:13\n\nx');
  });

  it('adds nothing when the stopwatch or timer has not counted anything', async () => {
    await saveTimeComment(true);
    expect(await stampSolveTime(1000, 'cpp17', 'x', T0)).toBe('x');
    await saveTimer(1000, initialTimer());
    expect(await stampSolveTime(1000, 'cpp17', 'x', T0)).toBe('x');
  });
});
