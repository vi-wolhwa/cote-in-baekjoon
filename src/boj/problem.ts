/**
 * Reads a Baekjoon problem from the problem page the user has open.
 * No network requests: everything comes from the current document (ADR-0001).
 */

export interface Sample {
  input: string;
  output: string;
}

export interface ProblemSections {
  description: string;
  input: string;
  output: string;
  limit?: string;
  hint?: string;
}

export interface Problem {
  id: number;
  title: string;
  timeLimitText: string;
  memoryLimitText: string;
  /** Time limit in milliseconds, if it could be read. */
  timeLimitMs?: number;
  /** Raw (unsanitized) HTML per section. Sanitize before rendering. */
  sections: ProblemSections;
  samples: Sample[];
  /** Problem type labels such as "spj", "interactive", "func", "subtask". */
  labels: string[];
  /**
   * 알고리즘 분류 names. Only a logged-in user's page has them (#240); older cached problems
   * have no field.
   */
  tags?: string[];
}

export const MAX_TAGS = 30;
export const MAX_TAG_LENGTH = 50;

const BOJ_ORIGIN = 'https://acmicpc.net';

export function parseProblemId(url: string): number | undefined {
  const m = /^https:\/\/(?:www\.)?acmicpc\.net\/problem\/(\d+)(?:[/?#]|$)/.exec(url);
  return m ? Number(m[1]) : undefined;
}

export function parseTimeLimitMs(text: string): number | undefined {
  const m = /([\d.]+)\s*초/.exec(text);
  if (!m) return undefined;
  const seconds = Number(m[1]);
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : undefined;
}

export function parseProblem(doc: Document, url: string): Problem | undefined {
  const id = parseProblemId(url);
  const title = doc.querySelector('#problem_title')?.textContent?.trim();
  const description = sectionHtml(doc, '#problem_description');
  if (id === undefined || !title || description === undefined) return undefined;

  const infoCells = doc.querySelectorAll('#problem-info tbody tr:first-child td');
  const timeLimitText = infoCells[0]?.textContent?.trim() ?? '';
  const memoryLimitText = infoCells[1]?.textContent?.trim() ?? '';

  const samples: Sample[] = [];
  for (let n = 1; ; n++) {
    const input = doc.querySelector(`#sample-input-${n}`);
    const output = doc.querySelector(`#sample-output-${n}`);
    if (!input || !output) break;
    samples.push({ input: input.textContent ?? '', output: output.textContent ?? '' });
  }

  const labels = [...doc.querySelectorAll('.problem-label')]
    .flatMap((el) => [...el.classList])
    .filter((c) => c.startsWith('problem-label-'))
    .map((c) => c.slice('problem-label-'.length));

  return {
    id,
    title,
    timeLimitText,
    memoryLimitText,
    timeLimitMs: parseTimeLimitMs(timeLimitText),
    sections: {
      description,
      input: sectionHtml(doc, '#problem_input') ?? '',
      output: sectionHtml(doc, '#problem_output') ?? '',
      limit: nonEmpty(sectionHtml(doc, '#problem_limit')),
      hint: nonEmpty(sectionHtml(doc, '#problem_hint')),
    },
    samples,
    labels: [...new Set(labels)],
    tags: parseTags(doc),
  };
}

/**
 * 알고리즘 분류: the page's `/problem/tag/{id}` links. Shown only to a logged-in user (product
 * owner 2026-11-29, #240), so a page with a login link gives none. The menu's
 * `/problem/tags` (all tags) is not one of them.
 */
export function parseTags(doc: Document): string[] {
  const outside = (a: Element) => !a.closest('.problem-text');
  const loggedOut = [...doc.querySelectorAll('a[href^="/login"]')].some(outside);
  if (loggedOut) return [];
  const names = [...doc.querySelectorAll('a[href*="/problem/tag/"]')]
    .filter((a) => outside(a) && /\/problem\/tag\/[^/?#]+\/?$/.test(a.getAttribute('href') ?? ''))
    .map((a) => (a.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter((name) => name.length > 0 && name.length <= MAX_TAG_LENGTH);
  return [...new Set(names)].slice(0, MAX_TAGS);
}

/** Returns the section's inner HTML with relative URLs made absolute. */
function sectionHtml(doc: Document, selector: string): string | undefined {
  const el = doc.querySelector(selector);
  if (!el) return undefined;
  const copy = el.cloneNode(true) as Element;
  keepCellColors(el, copy);
  restoreMathSource(copy);
  for (const node of copy.querySelectorAll('[src], [href]')) {
    for (const attr of ['src', 'href']) {
      const value = node.getAttribute(attr);
      if (value && value.startsWith('/') && !value.startsWith('//')) {
        node.setAttribute(attr, BOJ_ORIGIN + value);
      }
    }
  }
  return copy.innerHTML.trim();
}

/**
 * Table cells Baekjoon colours are part of the statement ("물에 잠기는 지점을 회색으로", #252).
 * The colour usually comes from a per-problem stylesheet (`.bg-2468 { background-color: #bbb }`)
 * that does not travel with the HTML, so write each coloured cell's computed background (its
 * own, else its row's) onto the copy, with a text colour that stays readable on it. Cells with
 * no colour, or a near-white one (striped rows), keep the IDE's own look.
 */
export function keepCellColors(source: Element, copy: Element) {
  const view = source.ownerDocument.defaultView;
  if (!view) return;
  const from = source.querySelectorAll('td, th');
  const to = copy.querySelectorAll('td, th');
  if (from.length !== to.length) return;
  from.forEach((cell, i) => {
    const row = cell.parentElement;
    const rgb =
      cellColor(view.getComputedStyle(cell).backgroundColor) ??
      (row?.tagName === 'TR' ? cellColor(view.getComputedStyle(row).backgroundColor) : undefined);
    const target = to[i] as HTMLElement | undefined;
    if (!rgb || !target) return;
    const [r, g, b] = rgb;
    const light = 0.299 * r + 0.587 * g + 0.114 * b > 140;
    target.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    target.style.color = light ? 'rgb(34, 34, 34)' : 'rgb(255, 255, 255)';
  });
}

/** An opaque, not near-white `rgb()`/`rgba()`/hex colour as [r, g, b]. */
function cellColor(value: string): [number, number, number] | undefined {
  const v = value.trim();
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(v)?.[1];
  const m = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/.exec(v);
  let parts: string[];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    parts = [0, 2, 4].map((i) => String(parseInt(full.slice(i, i + 2), 16)));
  } else if (m) {
    if (m[4] !== undefined && Number(m[4]) < 0.5) return undefined;
    parts = [m[1] ?? '0', m[2] ?? '0', m[3] ?? '0'];
  } else return undefined;
  const [r, g, b] = parts.map((n) => Math.min(255, Number(n))) as [number, number, number];
  if (r >= 240 && g >= 240 && b >= 240) return undefined;
  return [r, g, b];
}

/**
 * Baekjoon's MathJax replaces TeX with rendered output by the time the user clicks.
 * Its config appends the original source (delimiters included) to every formula as a
 * hidden `.mjx-copytext` span, so put that source back and let the IDE render it again.
 * Without a copy span, fall back to the assistive MathML the browser can draw itself.
 */
export function restoreMathSource(root: Element) {
  for (const container of root.querySelectorAll('mjx-container')) {
    const source = container.querySelector('.mjx-copytext')?.textContent?.replace(/\u200a/g, '');
    if (source) {
      container.replaceWith(root.ownerDocument.createTextNode(source));
      continue;
    }
    const mathml = container.querySelector('mjx-assistive-mml math');
    if (mathml) container.replaceWith(mathml);
  }
}

function nonEmpty(html: string | undefined): string | undefined {
  return html && html.replace(/<[^>]*>/g, '').trim() ? html : undefined;
}
