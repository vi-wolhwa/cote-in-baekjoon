// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  keepCellColors,
  parseProblem,
  parseProblemId,
  parseTags,
  parseTimeLimitMs,
} from '@/boj/problem';
import { outputsMatch } from '@/runner/compare';

const html = readFileSync('tests/fixtures/problem-sample.html', 'utf8');

function load(): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('parseProblem', () => {
  it('reads title, limits, sections, samples and labels', () => {
    const p = parseProblem(load(), 'https://acmicpc.net/problem/1000');
    expect(p).toBeDefined();
    expect(p?.id).toBe(1000);
    expect(p?.title).toBe('테스트용 덧셈');
    expect(p?.timeLimitText).toBe('0.5 초 (추가 시간 없음)');
    expect(p?.timeLimitMs).toBe(500);
    expect(p?.memoryLimitText).toBe('256 MB');
    expect(p?.samples).toEqual([
      { input: '1 2\n', output: '3\n' },
      { input: '10 20\n', output: '30\n' },
    ]);
    expect(p?.labels).toEqual(['spj']);
  });

  it('makes relative image and link URLs absolute', () => {
    const p = parseProblem(load(), 'https://www.acmicpc.net/problem/1000');
    expect(p?.sections.description).toContain('src="https://acmicpc.net/upload/images/sample.png"');
    expect(p?.sections.hint).toContain('href="https://acmicpc.net/board/list"');
  });

  it('reads 알고리즘 분류 once each, without the menu link to all tags', () => {
    expect(parseProblem(load(), 'https://acmicpc.net/problem/1000')?.tags).toEqual([
      '수학',
      '구현',
    ]);
  });

  it('gives no 알고리즘 분류 to a logged-out page', () => {
    const doc = load();
    const bar = doc.querySelector('.loginbar');
    if (!bar) throw new Error('no login bar');
    bar.innerHTML = '<li><a href="/login?next=%2Fproblem%2F1000">로그인</a></li>';
    expect(parseTags(doc)).toEqual([]);
  });

  it('ignores tag-like links inside the statement', () => {
    const doc = new DOMParser().parseFromString(
      '<div class="problem-text"><a href="/problem/tag/1">가짜</a><a href="/login">x</a></div>' +
        '<a href="/problem/tag/2">그래프 이론</a>',
      'text/html',
    );
    expect(parseTags(doc)).toEqual(['그래프 이론']);
  });

  it('drops empty optional sections', () => {
    expect(
      parseProblem(load(), 'https://acmicpc.net/problem/1000')?.sections.limit,
    ).toBeUndefined();
  });

  it('returns undefined outside a problem page', () => {
    expect(parseProblem(load(), 'https://acmicpc.net/status')).toBeUndefined();
  });
});

describe('url and limit helpers', () => {
  it('parses problem ids from both hosts', () => {
    expect(parseProblemId('https://acmicpc.net/problem/1000')).toBe(1000);
    expect(parseProblemId('https://www.acmicpc.net/problem/42?x=1')).toBe(42);
    expect(parseProblemId('https://acmicpc.net/problem/1000abc')).toBeUndefined();
    expect(parseProblemId('https://evil.example/acmicpc.net/problem/1')).toBeUndefined();
  });

  it('parses time limits', () => {
    expect(parseTimeLimitMs('2 초')).toBe(2000);
    expect(parseTimeLimitMs('1.5 초 (하단 참고)')).toBe(1500);
    expect(parseTimeLimitMs('')).toBeUndefined();
  });
});

describe('outputsMatch', () => {
  it('ignores trailing spaces and trailing newlines', () => {
    expect(outputsMatch('3  \n\n', '3\n')).toBe(true);
    expect(outputsMatch('1 2\r\n3', '1 2\n3\n')).toBe(true);
  });

  it('detects real differences', () => {
    expect(outputsMatch('3', '4')).toBe(false);
    expect(outputsMatch('1\n2', '1 2')).toBe(false);
  });

  it('accepts numbers within an allowed error, absolute or relative', () => {
    expect(outputsMatch('0.3333333333', '0.333333', 1e-6)).toBe(true);
    expect(outputsMatch('0.3334', '0.333333', 1e-6)).toBe(false);
    expect(outputsMatch('1000000.5', '1000000', 1e-6)).toBe(true);
    expect(outputsMatch('1.0 x', '1 x', 1e-6)).toBe(true);
    expect(outputsMatch('1.0 x', '1 y', 1e-6)).toBe(false);
    expect(outputsMatch('1 2', '1', 1e-6)).toBe(false);
    expect(outputsMatch('0.3333333333', '0.333333')).toBe(false);
  });
});

describe('formulas already rendered by Baekjoon', () => {
  const rendered = readFileSync('tests/fixtures/problem-rendered.html', 'utf8');
  const doc = () => new DOMParser().parseFromString(rendered, 'text/html');

  it('puts the original TeX back from the hidden copy text', () => {
    const p = parseProblem(doc(), 'https://acmicpc.net/problem/2');
    expect(p?.sections.description).toBe(
      String.raw`<p>\(a\)개의 값과 \(\binom{x}{y}\)을 구한다.</p>`,
    );
    expect(p?.sections.description).not.toContain('mjx-');
  });

  it('falls back to MathML when there is no copy text', () => {
    const p = parseProblem(doc(), 'https://acmicpc.net/problem/2');
    expect(p?.sections.input).toContain('<math');
    expect(p?.sections.input).not.toContain('mjx-container');
  });
});

describe('keepCellColors (#252)', () => {
  it('writes the computed background of coloured cells onto the copy', () => {
    document.head.innerHTML = '<style>.bg-2468 { background-color: #bbb; }</style>';
    document.body.innerHTML = `<div id="d"><table>
      <tr><td class="bg-2468">6</td><td>8</td><td style="background-color: rgb(255, 255, 0)">2</td></tr>
      <tr style="background-color: #224"><td>1</td><td style="background-color: #f9f9f9">2</td>
      <td style="background-color: rgba(0, 0, 0, 0.1)">3</td></tr></table></div>`;
    const source = document.getElementById('d') as Element;
    const copy = source.cloneNode(true) as Element;
    keepCellColors(source, copy);
    const cells = [...copy.querySelectorAll('td')].map((td) => td.getAttribute('style') ?? '');
    expect(cells[0]).toContain('background-color: rgb(187, 187, 187)');
    expect(cells[0]).toContain('color: rgb(34, 34, 34)');
    expect(cells[1]).toBe('');
    expect(cells[2]).toContain('background-color: rgb(255, 255, 0)');
    // The row's colour when the cell has none; light text on a dark colour.
    expect(cells[3]).toContain('background-color: rgb(34, 34, 68)');
    expect(cells[3]).toContain('color: rgb(255, 255, 255)');
    // Near-white stripes and faint tints keep the IDE's own look… on the cells' own value.
    expect(cells[4]).not.toContain('249');
    expect(cells[5]).not.toContain('0.1');
  });

  it('does nothing without a window (a parsed, detached document)', () => {
    const doc = new DOMParser().parseFromString(
      '<div id="d"><table><tr><td style="background-color: #bbb">1</td></tr></table></div>',
      'text/html',
    );
    const source = doc.getElementById('d') as Element;
    const copy = source.cloneNode(true) as Element;
    expect(() => keepCellColors(source, copy)).not.toThrow();
  });
});
