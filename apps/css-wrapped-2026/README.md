# CSS Wrapped 2026 플레이그라운드

Chrome 개발자 관계(DevRel) 팀이 정리한 [CSS Wrapped 2026](https://chrome.dev/css-wrapped-2026/)의 33개 웹 UI 기능을 한국어 설명과 함께 직접 고쳐 볼 수 있는 CodePen 스타일 플레이그라운드입니다. 원문을 한국어로 정리한 비공식 학습 자료입니다.

## 실행

빌드 과정이 없습니다. `index.html`을 Chrome에서 열면 됩니다. 대부분의 기능은 Chrome 144~158에 추가되었으므로 최신 Chrome에서 여는 것을 권장합니다. 지원하지 않는 브라우저에서는 사이드바와 설명 패널에 미지원 표시가 나타나고, 데모는 대체 화면을 보여 줍니다.

## 구성

- `types.d.ts`: 기능 레코드의 데이터 계약(`Feature`, `Code`, `Category` 타입)과 규칙입니다. 브라우저는 이 파일을 읽지 않고, 타입 검사에만 사용합니다.
- `registry.js`: 카테고리, 레코드 검증(`validate()`), 미리보기 문서를 만드는 `buildDoc()`
- `features/*.js`: 카테고리별 기능 레코드(한국어 설명, 핵심 문법, 대체 방법, 편집 가능한 데모 코드)
- `shell/*.js`: 화면을 구성하는 부분입니다. 파일마다 전역 상수 하나(`ShellUtil`, `ShellEditors` 등)를 선언합니다.
  - `util.js`: DOM, 저장소, 환경 확인 도우미
  - `highlight.js`: 구문 강조(출력은 모두 이스케이프된 HTML)
  - `drafts.js`: 기능별 수정본 저장. 원래 예제가 바뀌면 수정본을 "오래된 수정본"으로 표시합니다.
  - `layout.js`: 레이아웃, 패널, 분할 막대 같은 사용자 설정
  - `editors.js`, `preview.js`, `sidebar.js`, `desc.js`: 편집기, 미리보기와 콘솔, 기능 목록, 설명 패널
- `app.js`: 진입점입니다. `window.CSSW`를 읽는 유일한 파일이며, 위 부분을 연결하고 현재 기능, 수정본 저장, 알림, 라우팅을 관리합니다.
- `index.html`, `styles.css`: 화면 구조와 스타일
- `scripts/verify.mjs`: 모든 레코드를 검증하고 각 데모를 실제 Chrome에서 열어 오류와 스크린샷을 확인하는 스크립트
- `scripts/check-shell.mjs`: 실제 Chrome에서 화면을 조작해 편집, 초기화, 수정본 알림, 멈춤 표시 같은 동작을 확인하는 스크립트

모듈 스크립트(`type="module"`)를 쓰지 않는 이유는 Chrome이 `file://`에서 모듈을 불러오지 않기 때문입니다. 새 스크립트 파일을 추가하면 `index.html`에도 순서에 맞게 넣어야 하며, 루트 테스트가 이를 확인합니다.

## 보안 제약

미리보기는 기본적으로 `sandbox` iframe에서 실행됩니다. `sameOrigin: true`인 데모(현재 2개)만 호스트 페이지와 같은 출처에서 실행되며, 이런 미리보기는 호스트 페이지와 저장소에 접근할 수 있습니다. 지금은 이 저장소의 데모나 사용자가 직접 입력한 코드만 실행하므로 안전합니다. 링크 공유나 가져오기처럼 외부에서 온 코드를 실행하는 기능을 추가한다면, 그 코드는 `sameOrigin` 미리보기에서 실행하면 안 됩니다.

## 검증

저장소 루트에서 의존성을 설치한 뒤 실행합니다.

```bash
pnpm install
pnpm test        # 레코드, 구문 강조, 수정본 저장 테스트(루트 test/)
pnpm typecheck   # types.d.ts 기준 타입 검사
pnpm --filter @js-something/css-wrapped-2026 verify       # 데모 단독 실행
pnpm --filter @js-something/css-wrapped-2026 verify:app   # 전체 앱에서 실행
pnpm --filter @js-something/css-wrapped-2026 check:shell  # 편집, 초기화, 수정본 알림, 멈춤 표시, 목록, 레이아웃 동작 확인
```

`verify`는 컴퓨터에 설치된 Google Chrome을 사용하며, `CHROME_PATH`로 다른 실행 파일을 지정할 수 있습니다. 인자로 기능 id나 `features/<파일>.js`를 넘기면 해당 기능만 검사합니다(예: `pnpm --filter @js-something/css-wrapped-2026 verify focusgroup`). 기본 화면 배율은 2배이며 `--dpr 1`처럼 바꿀 수 있습니다. 데모 단독 모드는 게시 환경과 같은 `base-uri 'none'` CSP를 적용하고, 데모에 `#` 링크가 있으면 하나를 눌러 미리보기가 다른 문서로 이동하지 않는지도 확인합니다. CI는 `verify`, `verify:app`, `check:shell`을 GitHub 러너의 Chrome으로 실행합니다. 이때 기능 지원 여부(`detect`)는 결과에 표시만 하고, 오류가 있을 때만 실패로 처리합니다.
