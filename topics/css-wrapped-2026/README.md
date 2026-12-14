# CSS Wrapped 2026 플레이그라운드

Chrome 개발자 관계(DevRel) 팀이 정리한 [CSS Wrapped 2026](https://chrome.dev/css-wrapped-2026/)의 33개 웹 UI 기능을 한국어 설명과 함께 직접 고쳐 볼 수 있는 CodePen 스타일 플레이그라운드입니다. 원문을 한국어로 정리한 비공식 학습 자료입니다.

## 실행

빌드 과정이 없습니다. `index.html`을 Chrome에서 열면 됩니다. 대부분의 기능은 Chrome 144~158에 추가되었으므로 최신 Chrome에서 여는 것을 권장합니다. 지원하지 않는 브라우저에서는 사이드바와 설명 패널에 미지원 표시가 나타나고, 데모는 대체 화면을 보여 줍니다.

## 구성

- `registry.js`: 기능 레코드의 데이터 계약(`Feature` 타입), 카테고리, 미리보기 문서를 만드는 `buildDoc()`
- `features/*.js`: 카테고리별 기능 레코드(한국어 설명, 핵심 문법, 대체 방법, 편집 가능한 데모 코드)
- `index.html`, `styles.css`, `app.js`: 편집기, 미리보기, 콘솔, 설명 패널로 구성된 화면
- `scripts/verify.mjs`: 모든 레코드를 검증하고 각 데모를 실제 Chrome에서 열어 오류와 스크린샷을 확인하는 스크립트

## 검증

`playwright-core`를 별도 폴더에 설치한 뒤 경로를 지정해 실행합니다.

```bash
npm i --prefix /tmp/pw playwright-core
PLAYWRIGHT_CORE=/tmp/pw/node_modules/playwright-core node scripts/verify.mjs          # 데모 단독 실행
PLAYWRIGHT_CORE=/tmp/pw/node_modules/playwright-core node scripts/verify.mjs --app    # 전체 앱에서 실행
```

`CHROME_PATH`로 브라우저 경로를 바꿀 수 있고, 인자로 기능 id나 `features/<파일>.js`를 넘기면 해당 기능만 검사합니다. 기본 화면 배율은 2배이며 `--dpr 1`처럼 바꿀 수 있습니다. 데모 단독 모드는 게시 환경과 같은 `base-uri 'none'` CSP를 적용하고, 데모에 `#` 링크가 있으면 하나를 눌러 미리보기가 다른 문서로 이동하지 않는지도 확인합니다.
