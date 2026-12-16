# js-something

서로 독립적으로 실행되는 앱을 모은 pnpm 모노레포입니다. 각 앱은 `apps/` 아래에서 자체 의존성, 설정, 소스, 테스트를 관리합니다.

## 요구 사항

- Node.js 22 이상
- pnpm 10.x

## 설치

```bash
pnpm install
```

## 전체 워크스페이스 명령

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm clean
```

`pnpm test`는 루트 `test/`의 구조 테스트를 실행한 뒤, `test` 스크립트를 제공하는 모든 앱에서 테스트를 실행합니다. 나머지 명령도 해당 스크립트를 제공하는 앱에서만 실행됩니다.

## 새 앱 추가

1. `apps/<kebab-case-name>` 폴더를 만듭니다.
2. 의존성이나 스크립트가 필요하면 폴더 안에 `package.json`을 두고, 패키지 이름을 `@js-something/<kebab-case-name>`으로 지정합니다.
3. 필요에 따라 `dev`, `build`, `start`, `test`, `typecheck`, `clean` 스크립트를 제공합니다.
4. 해당 앱의 의존성은 그 앱의 `package.json`에 직접 선언합니다.

루트 설정이나 다른 앱에 의존하지 않으면 새 폴더는 `pnpm-workspace.yaml`의 `apps/*` 규칙에 의해 자동으로 포함됩니다. 빌드 과정이 없는 정적 앱은 `package.json` 없이 둘 수 있으며, 이런 앱은 워크스페이스 명령의 대상이 아닙니다.

## 현재 앱

- [`css-wrapped-2026`](apps/css-wrapped-2026): Chrome CSS Wrapped 2026의 33개 웹 UI 기능을 한국어 설명과 편집 가능한 데모로 살펴보는 CodePen 스타일 정적 플레이그라운드입니다. 빌드 과정 없이 `apps/css-wrapped-2026/index.html`을 Chrome에서 열면 됩니다. 검증 방법은 해당 앱의 [README](apps/css-wrapped-2026/README.md)를 참고합니다.
- [`goose-dream`](apps/goose-dream): 카니발의 「거위의 꿈」을 악보의 코드 진행으로 만든 반주나 직접 불러온 MIDI 파일로 들으며, 밤하늘을 나는 거위와 흐르는 음표를 보는 정적 페이지입니다. 소리는 MIDI 신스, 8비트, 실제 피아노 중에서 고를 수 있으며, 멜로디와 가사는 들어 있지 않습니다. 빌드 과정 없이 `apps/goose-dream/index.html`을 Chrome에서 열면 됩니다. 자세한 내용은 해당 앱의 [README](apps/goose-dream/README.md)를 참고합니다.
- [`my-way`](apps/my-way): 프랭크 시나트라의 「My Way」를 악보의 코드 진행으로 만든 반주나 직접 불러온 MusicXML 악보(.mxl, .musicxml)로 들으며, 막이 내리는 무대 위로 흐르는 음표를 보는 정적 페이지입니다. 소리는 MIDI 신스, 8비트, 실제 피아노 중에서 고를 수 있으며, 멜로디와 가사는 들어 있지 않습니다. 빌드 과정 없이 `apps/my-way/index.html`을 Chrome에서 열면 됩니다. 자세한 내용은 해당 앱의 [README](apps/my-way/README.md)를 참고합니다.
