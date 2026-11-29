/**
 * Frequently asked questions (#80). The single source for the extension's help page
 * (help.html), the popup's 도움말 tab and docs/help.md (`npm run help:md` writes it).
 *
 * Text is plain with three inline marks: `code`, **bold** and [label](https://link).
 * inlineParts() splits them so pages can render them as elements, never as HTML.
 */
import { ISSUE_FORMS, REPO_URL, type IssueKind } from './report.ts';

export interface HelpSection {
  /** Anchor on the help page: help.html#{id}. */
  id: string;
  title: string;
  /** Paragraph before the list. */
  intro?: string;
  items: string[];
  /** Paragraph after the list. */
  outro?: string;
  /** Issue form for "해결되지 않았나요? 신고하기". */
  report: IssueKind;
  /**
   * Other words people search with (help page search, help-search.ts). Not shown on the
   * page and not written to docs/help.md.
   */
  keywords?: readonly string[];
}

export const HELP_TITLE = '자주 묻는 질문과 해결 방법';

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: 'no-button',
    title: '풀이 버튼이 안 보여요',
    items: [
      '백준 **문제 페이지**(`acmicpc.net/problem/번호`)에서만 문제 위 메뉴의 "N번"과 "제출" 사이에 "코딩테스트" 버튼이 나옵니다.',
      '확장을 설치하거나 업데이트한 직후에는 열려 있던 백준 탭을 새로고침해 주세요.',
      '`chrome://extensions`에서 확장이 켜져 있는지 확인해 주세요.',
    ],
    report: 'bug',
    keywords: ['버튼 없음', '풀기 버튼', '코테 화면', '안 나와요', '새로고침', '설치', '업데이트'],
  },
  {
    id: 'auto-submit',
    title: '자동 제출이 안 돼요',
    items: [
      '제출은 팝업 없이 **뒤쪽 탭**에서 진행됩니다. 그 탭에 **보안 확인**(그림 고르기 등)이 나오면 자동으로 누르지 않고 "직접 확인이 필요해요"가 뜹니다. **직접 확인**을 눌러 그 탭에서 제출해 주세요.',
      '고른 언어가 백준 **언어 목록**에 없으면 언어 설정 페이지로 이동합니다. 언어를 추가한 뒤 다시 제출해 주세요.',
      '코드에 백준 방화벽에 막히는 문자열이 있으면 직접 제출을 안내합니다.',
      '백준에 **로그인**되어 있지 않으면 "로그인되어 있지 않아요"가 뜹니다. **직접 확인**을 눌러 그 탭에서 로그인하면 이어서 제출합니다.',
      '제출 탭을 제출 전에 닫았다면 다시 "제출하기"를 눌러 주세요.',
    ],
    report: 'bug',
    keywords: [
      '제출 안됨',
      '제출 버튼',
      '캡차',
      '보안 확인',
      '언어 설정',
      '방화벽',
      '로그인',
      '제출 탭',
      '직접 확인',
      '팝업',
    ],
  },
  {
    id: 'judge-result',
    title: '채점 결과가 풀이 화면에 안 떠요',
    items: [
      '채점 중에는 풀이 화면에 도는 표시가 보입니다. 채점이 끝나면 뒤쪽 제출 탭이 저절로 닫히고 결과가 나옵니다.',
      '"기다리는 중"은 백준 채점 대기열에서 차례를 기다리는 상태입니다. 백준 채점 서버가 붐비면 오래 걸릴 수 있고, 확장 프로그램이 늦추는 것은 아닙니다.',
      '결과를 읽기 전에 제출 탭을 닫았다면 "결과를 아직 못 받았어요"의 **결과 다시 확인**을 눌러 주세요. 내 채점 현황을 뒤쪽 탭으로 열어 결과를 읽어 옵니다.',
      '백준 로그인이 풀려 있으면 결과를 읽을 수 없습니다.',
    ],
    report: 'bug',
    keywords: [
      '채점 현황',
      '결과 안 나옴',
      '채점 중',
      '기다리는 중',
      '채점 느림',
      '맞았습니다',
      '틀렸습니다',
      '로그인',
    ],
  },
  {
    id: 'run-diff',
    title: '백준과 실행 결과가 달라요',
    intro: '브라우저 실행은 백준 채점 서버와 다릅니다. 최종 결과는 항상 백준 채점입니다.',
    items: [
      '**시간**: 브라우저가 더 느릴 수 있어 문제 시간 제한의 3배(최대 10초)까지 기다립니다.',
      '**메모리**: 메모리 제한은 검사하지 않습니다.',
      '**재귀 깊이**: C, C++, Java는 약 1만 단계까지 안정적입니다. 백준에서는 더 깊이 될 수 있습니다.',
      '**C++**: 예외(`throw`, `try`)를 쓸 수 없습니다. 백준 제출에서는 정상 동작합니다.',
      '**Java**: `String.format("%.2f")` 반올림이 조금 다를 수 있고, 예외가 나면 이름만 보입니다. 컴파일러가 최신이라 Java 8에서 안 되는 문법(`var` 등)이 여기서는 될 수 있습니다.',
      '**TypeScript**: 타입을 지우고 JavaScript로 실행해서 타입 검사를 하지 않습니다. 타입 오류는 백준에서 컴파일 에러가 될 수 있습니다.',
      '**Python**: 표준 라이브러리만 쓸 수 있습니다.',
    ],
    outro: `차이가 이상하면 [실행 결과가 백준과 달라요](${REPO_URL}/issues/new?template=${ISSUE_FORMS['run-diff']})로 알려 주세요.`,
    report: 'run-diff',
    keywords: [
      '시간 초과',
      '메모리 초과',
      '런타임 에러',
      '스택 오버플로',
      'stack overflow',
      '반올림',
      'printf',
      'numpy',
      '라이브러리',
      '결과가 달라요',
    ],
  },
  {
    id: 'languages',
    title: '어떤 언어를 쓸 수 있나요?',
    intro: '언어 선택 목록은 **브라우저에서 실행**과 **제출만** 두 묶음으로 나뉩니다.',
    items: [
      '**브라우저에서 실행**: C99, C11, C++14, C++17, C++20, Python 3, PyPy3, Java 8, Java 11, JavaScript, TypeScript. **코드 실행**으로 예제를 돌려 본 뒤 제출합니다.',
      '**제출만**: Kotlin (JVM), Rust 2021, Go, Swift, C#, Ruby. 브라우저에서 실행할 수 없어 **코드 실행**이 꺼져 있습니다. 제출하면 백준이 채점합니다.',
      'C++14·C++17·C++20, Java 8·Java 11, C99·C11은 같은 코드를 함께 씁니다. 표준만 바꿔 실행하고 제출할 수 있습니다.',
      '**solution 함수**는 C++, Java, Python, JavaScript에서 쓸 수 있습니다. C, TypeScript와 제출만 되는 언어는 표준 입출력으로 풉니다.',
    ],
    outro: `다른 언어가 필요하면 [기능 제안](${REPO_URL}/issues/new?template=${ISSUE_FORMS.feature})으로 알려 주세요.`,
    report: 'bug',
    keywords: [
      '언어',
      '지원 언어',
      'C언어',
      'C11',
      'C++20',
      'Java 8',
      'TypeScript',
      'Kotlin',
      'Rust',
      'Go',
      'Swift',
      'C#',
      'Ruby',
      '제출만',
      '코드 실행 안 됨',
    ],
  },
  {
    id: 'solution-function',
    title: 'solution 함수로 풀고 싶어요 (입출력 형식)',
    intro:
      '언어 선택 옆 **solution 함수**가 켜져 있으면 `solution(a, b)`처럼 함수만 작성합니다. 표준 입력을 읽고 결과를 출력하는 **입출력 코드**는 확장이 붙여서 실행하고 제출합니다.',
    items: [
      '에디터 위 **입출력 형식**을 열면 매개변수와 반환값이 보입니다. "예제로 추론함"이 붙은 형식은 확장이 예제로 짐작한 것이라 틀릴 수 있습니다. 틀렸다면 표에서 매개변수를 고치거나 추가·삭제하고 **저장**하세요. 형식이 예제와 맞지 않으면 **입출력 형식** 오른쪽에 노란 느낌표가 보이고, 마우스를 올리면 이유가 나옵니다. 예제를 모두 읽고 다시 쓸 수 있어야 저장됩니다.',
      '공백이 든 한 줄은 `line`, 그런 줄 여러 개는 `line[]`, 단어와 수가 섞인 행은 `string[][]`로 받습니다. 개수 없이 `0`이나 `-1 -1` 같은 줄로 끝나면 읽는 방법을 **끝내는 줄까지**로, 입력이 끝날 때까지 이어지면 **입력 끝까지**로 고르세요. 줄마다 모양이 다른 출력(별 찍기, `Case #1: …`)은 반환 타입 `line[]`로 줄마다 문자열을 돌려주세요.',
      '형식을 알 수 없는 문제는 스위치가 꺼진 채 표준 입출력으로 열립니다. **형식 만들기**로 직접 정의할 수 있습니다. 인터랙티브·함수 구현 문제는 표준 입출력으로만 풉니다.',
      'solution 함수가 켜져 있으면 왼쪽 예제가 **입출력 예** 표(매개변수마다 한 열과 result)로 보이고, 실행 결과의 입력값과 기댓값도 매개변수와 반환값으로 보입니다.',
      '스위치를 끄고 켜도 코드는 사라지지 않습니다. 두 방식의 코드를 따로 저장합니다.',
      '모든 언어에서 solution 함수로 풀 수 있습니다. 시작 코드에 그 언어의 시그니처와 자동으로 붙는 줄이 적혀 있습니다. 예를 들어 C++은 `bits/stdc++.h`와 `using namespace std;`가 앞에 붙고, Java·Kotlin·C#은 `class Solution` 안에 씁니다. C는 배열을 포인터와 길이(`arr`, `arr_len`)로 받고, 배열을 돌려줄 때는 `*ret_len`에 길이를 적습니다.',
      '백준에는 함수와 입출력 코드를 합친 코드가 제출되어 **내 소스**에 입출력 코드도 보입니다. Kotlin, Rust, Go, Swift, C#, Ruby는 브라우저에서 실행할 수 없어 제출만 됩니다. 이 언어들의 입출력 코드는 실제 컴파일러로 검사했지만, 백준의 컴파일러 버전과 다를 수 있습니다.',
      'solution 함수 안에서 출력하면 답과 섞여 틀릴 수 있습니다. JavaScript에서 `long` 값이 2^53을 넘으면 BigInt로 전달됩니다.',
      '형식이 틀렸다면 **형식 오류 신고**를 눌러 알려 주세요. 문제 번호와 형식만 담긴 이슈가 열립니다(코드·문제 본문은 보내지 않습니다). 확인한 뒤 다음 버전에서 고칩니다.',
    ],
    report: 'bug',
    keywords: [
      'solution',
      '함수',
      '입출력 코드',
      '형식',
      '파라미터',
      '매개변수',
      '추론',
      '신고',
      '표준 입출력',
      'stdin',
    ],
  },
  {
    id: 'mock-exam',
    title: '모의 시험은 어떻게 보나요?',
    intro:
      '여러 문제를 제한 시간 안에 푸는 시험입니다. 팝업의 **모의 시험** 탭이나 백준 문제 메뉴의 "모의시험"에서 시작합니다.',
    items: [
      '난이도, 알고리즘, 문제 수, 제한 시간을 고르면 **solved.ac**에서 조건에 맞는 문제를 무작위로 고릅니다. 처음 한 번은 solved.ac 접근 허용을 묻습니다.',
      '**포함할 문제**에 문제 번호를 넣으면 조건과 관계없이 그 문제가 꼭 나옵니다. 넣은 문제는 문제 수보다 많을 수 없습니다. 백준 메뉴의 "모의시험"으로 열면 그 문제가 미리 들어가 있고, 뺄 수 있습니다.',
      '백준에 로그인한 채로 백준 문제 페이지를 한 번 열면 아이디를 알게 되어 **이미 푼 문제를 뺄 수** 있습니다.',
      '시험을 시작하면 문제를 하나씩 뒤쪽 탭으로 열어 읽습니다. 탭이 잠깐씩 보였다 닫혀도 정상입니다.',
      '시험 중 **제출하기**는 백준에 제출하지 않고 **답안을 저장**합니다. 다시 누르면 지금 코드로 바뀝니다.',
      '시험이 끝나면(시험 종료 또는 시간 끝) 저장한 답안을 **하나씩 차례로** 백준에 제출하고 결과 화면에 채점 결과를 보여 줍니다. 다 낼 때까지 결과 화면을 닫지 말아 주세요.',
      '제출 탭에 보안 확인 등이 나오면 "직접 확인이 필요해요"가 뜹니다. **직접 확인**을 눌러 직접 제출해 주세요. 실패한 답안은 **다시 제출**로, 결과를 못 받은 답안은 **결과 다시 확인**으로 다시 읽어 옵니다.',
      '"조건에 맞는 문제가 N개뿐이에요"가 나오면 난이도나 알고리즘을 더 고르거나 문제 수를 줄여 주세요.',
    ],
    report: 'bug',
    keywords: [
      '모의시험',
      '시험',
      'solved.ac',
      '티어',
      '제한 시간',
      '결과 공개',
      '이미 푼 문제',
      '포함할 문제',
      '문제 번호',
    ],
  },
  {
    id: 'translation',
    title: '영어로 된 문제를 한국어로 보고 싶어요',
    items: [
      '한국어가 아닌 문제는 자동으로 한국어로 번역합니다. Chrome, Edge, Whale에서 됩니다.',
      '번역할 때 문제 본문을 Google 번역으로 보냅니다(코드와 예제는 보내지 않고, 한국어 문제는 보내지 않습니다). 웹 번역이 안 되면 브라우저의 내장 번역기를 쓰고, 처음에는 **한국어로 번역**을 눌러 번역 모델을 내려받아야 할 수 있습니다.',
      '문제 설명 위의 **번역 / 원문**으로 원문과 번역을 바꿔 볼 수 있고, 고른 쪽을 기억합니다. 수식, 인라인 코드, 예제는 번역하지 않고 문장 속 제자리에 둡니다.',
    ],
    report: 'bug',
    keywords: ['번역', '영어', '원문', '일본어', '외국어', 'translate'],
  },
  {
    id: 'code-lost',
    title: '코드가 사라졌어요',
    items: [
      '작성 중인 코드는 문제·언어별로 자동 저장되고, 실수로 창을 닫았을 때를 위해 **마지막 저장 뒤 3시간 동안** 다시 열면 되살아납니다. 언어를 바꿨다면 원래 언어로 돌아가 보세요.',
      '제출한 코드는 문제 영역의 **제출 기록** 탭 **내 제출**에서 백준에서 불러와 볼 수 있고, **편집기로 불러오기**로 되돌릴 수 있습니다(백준에 로그인한 상태에서).',
      '**확장을 삭제하면 브라우저에 저장된 데이터(임시 저장 코드, 테스트 케이스, 모의 시험 기록, 설정)도 지워집니다.** 제출한 코드는 백준에 남아 있습니다.',
    ],
    report: 'bug',
    keywords: [
      '코드 사라짐',
      '삭제',
      '복구',
      '저장 안 됨',
      '자동 저장',
      '제출 기록',
      '지난 제출',
      '이전 코드',
    ],
  },
  {
    id: 'slow-start',
    title: '첫 실행이 느려요',
    intro:
      'Python, C, C++, Java는 처음 실행할 때 실행 환경을 불러오느라 1~7초 걸립니다. 그다음부터는 빠릅니다.',
    items: [],
    report: 'bug',
    keywords: ['로딩', '느림', '오래 걸려요', '처음 실행', '실행 환경'],
  },
];

/** Suggested keywords under the help page's search box; each finds at least one section. */
export const HELP_SUGGESTIONS: readonly string[] = [
  '자동 제출',
  '버튼이 안 보여요',
  '시간 초과',
  '언어 추가',
  '채점 결과',
  '코드 사라짐',
  'Java',
  'C++ 예외',
  '재귀',
];

export type InlinePart =
  { kind: 'text' | 'code' | 'strong'; text: string } | { kind: 'link'; text: string; href: string };

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;

/** Splits help text into plain text, `code`, **bold** and https links. */
export function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) });
    if (m[1] !== undefined) parts.push({ kind: 'code', text: m[1] });
    else if (m[2] !== undefined) parts.push({ kind: 'strong', text: m[2] });
    else parts.push({ kind: 'link', text: m[3] ?? '', href: m[4] ?? '' });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}

/** docs/help.md, generated from HELP_SECTIONS. */
export function helpMarkdown(): string {
  const lines = [
    `# ${HELP_TITLE}`,
    '',
    `확장 팝업의 **도움말** 탭과 같은 내용입니다. 해결되지 않으면 [문제 신고](${REPO_URL}/issues/new/choose)를 남겨 주세요.`,
    '',
  ];
  for (const section of HELP_SECTIONS) {
    lines.push(`## ${section.title}`, '');
    if (section.intro) lines.push(section.intro, '');
    if (section.items.length) lines.push(...section.items.map((item) => `- ${item}`), '');
    if (section.outro) lines.push(section.outro, '');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}
