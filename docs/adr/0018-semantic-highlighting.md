# ADR-0018: 이름 목록과 규칙으로 하는 시맨틱 하이라이팅

- 상태: 채택
- 날짜: 2026-11-29
- 관련: #236, #237

## 배경

에디터 구문 색에 네 가지 역할이 빠져 있었다(#237, 12개 언어를 실제 파서와 지금 테마로 확인).

- 타입·클래스·네임스페이스: 파서는 구분하지만 다크 테마에서 일반 글자색이었다(`int`, `vector`, `String`, `std`).
- 함수·메서드 호출: 파서는 구분하지만 테마에 색이 없었다(`print()`, `printf()`, `Math.max()`).
- 내장 객체·상수: 파서가 일반 변수와 구분하지 못한다(`Math`, `console`, `System`, `cin`, `Infinity`).
- 전처리기·매크로와 문자열 escape: 색이 없었다(`#include`, `#define`).

제출 전용 언어(Kotlin·Rust·Go·Swift·C#·Ruby)는 CodeMirror 5 모드(ADR-0007)라 호출과 타입을 거의 구분하지 못한다. #236은 C++에 시맨틱 하이라이팅을 바랐다.

진짜 시맨틱 하이라이팅은 언어 서버(C++이면 clangd)가 이름의 뜻을 알려 주는 방식이다. clangd를 WebAssembly로 넣으면 압축을 푼 크기가 62~82MB이고, 언어마다 서버가 따로 있어야 한다. 확장은 이미 실행기(clang·Pyodide·TeaVM)로 130MB이고, 코딩 테스트 답안 한 파일에는 이름의 뜻을 추론하는 것보다 자주 쓰는 내장 이름을 알아보는 것이 더 쓸모 있다.

## 결정

언어 서버 없이 두 겹으로 칠한다.

1. 테마(`src/ide/editor-theme.ts`): Lezer 파서(JS·TS·Python·Java·C·C++)가 이미 붙이는 태그에 색을 준다.
   - type: `typeName`, `standard(typeName)`, `className`, `definition(className)`, `namespace`
   - 호출: `function(variableName)`, `function(propertyName)`
   - 전처리기: `processingInstruction`, `special(name)`, `macroName` (keyword 색)
   - 상수: `escape`
   - 같은 태그는 마지막 규칙이 이기므로, 전에 `typeName`·`className`에 색을 주던 규칙에서 그 태그를 뺀다. 함수 정의 이름은 더 구체적인 규칙이라 호출 색보다 정의 색이 이긴다.
2. 시맨틱 층(`src/ide/semantic-highlight.ts`, 규칙은 `src/ide/semantic-rules.ts`): 보이는 범위의 구문 트리에서 이름 잎 노드(`VariableName`, `Identifier`, `variableName`, `variable`, `atom`, `builtin`, `standard`)만 보고 `Decoration.mark`로 칠한다.
   - 내장 객체 → type 색(앞이 `.`이면 건너뜀): JS·TS `Math`, `console`, `JSON`, `Number` 등, Python `int`, `str`, `list` 등, C·C++ `std`, `cin`, `cout`, `cerr`, `endl`
   - 상수 → 상수 색: JS·TS `Infinity`, `NaN`, `undefined`, Go `nil`, `iota`
   - 내장 함수 → 호출 색(앞이 `.`이면 건너뜀): Ruby `puts`, `gets` 등, Go `len`, `make`, `append` 등
   - 제출 전용 언어: 이름 뒤에 (공백을 건너) `(`가 오면 호출
   - Java·Kotlin·Rust·Swift·C#: 앞이 `.`이 아니고 `/^[A-Z][a-z]\w*$/`인 이름은 type
   - 플러그인은 `Prec.high`라 CodeMirror가 그 표시를 구문 색 span 안쪽에 그린다. 안쪽 요소의 색이 이기므로 시맨틱 색이 보인다(DOM 테스트로 확인).
   - `languageExtension`에 넣어 편집기와 제출 기록의 코드 보기가 함께 쓴다.

색은 제품 책임자가 목업으로 승인했다. 다크: type `#70C0B1`, 호출 `#7AA6DA`, 전처리기 `#C38FE5`, 상수 `#A16A94`. 라이트: type `#008855`, 호출 `#3300AA`, 전처리기 `#9C27B0`, 상수 `#221199`.

## 결과

- #236과 #237이 해결된다. 12개 언어 모두 타입·호출·내장 객체가 구분되어 보인다.
- 빌드 크기는 약 2.5KB 늘었다(`npm run build` 출력 전체 130,249,900 → 130,252,438바이트). clangd를 넣는 것보다 수만 배 작다.
- 이름 목록에 없는 라이브러리 이름이나, 사용자가 같은 이름의 변수를 만든 경우(`let Math = 1`)는 뜻과 다르게 칠할 수 있다. 색만 바뀌고 동작에는 영향이 없다.
- 대문자 규칙은 상수처럼 모두 대문자인 이름(`MAX`)은 건드리지 않는다. 제출 전용 언어에서 대문자 이름 뒤에 `(`가 오면(생성자 호출) 호출 색이 된다.
- 목록이 모자라면 `semantic-rules.ts`의 표에 이름을 더하고, 언어별 테스트(`tests/semantic-highlight.test.ts`)에 대표 토큰을 더한다. 언어 서버가 필요해지면 크기와 이득을 재고 새 ADR로 남긴다.
