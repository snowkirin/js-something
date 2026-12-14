# js-something

서로 독립적으로 실행되는 TypeScript 주제를 모은 pnpm 모노레포입니다. 각 주제는 `topics/` 아래에서 자체 의존성, 설정, 소스, 테스트를 관리합니다.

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

각 명령은 해당 스크립트를 제공하는 모든 주제에서 실행됩니다.

## 특정 주제 실행

샘플 주제를 개발 모드로 실행합니다.

```bash
pnpm --filter @js-something/hello-typescript dev
```

빌드 결과를 실행하려면 다음 명령을 사용합니다.

```bash
pnpm --filter @js-something/hello-typescript build
pnpm --filter @js-something/hello-typescript start
```

## 새 주제 추가

1. `topics/<kebab-case-name>` 폴더를 만듭니다.
2. 패키지 이름을 `@js-something/<kebab-case-name>`으로 지정합니다.
3. 폴더 안에 독립된 `package.json`, `tsconfig.json`, `src/`, `test/`를 둡니다.
4. 필요에 따라 `dev`, `build`, `start`, `test`, `typecheck`, `clean` 스크립트를 제공합니다.
5. 해당 주제의 의존성은 그 주제의 `package.json`에 직접 선언합니다.

루트 설정이나 다른 주제에 의존하지 않으면 새 폴더는 `pnpm-workspace.yaml`의 `topics/*` 규칙에 의해 자동으로 포함됩니다.

## 현재 주제

- [`css-wrapped-2026`](topics/css-wrapped-2026): Chrome CSS Wrapped 2026의 33개 웹 UI 기능을 한국어 설명과 편집 가능한 데모로 살펴보는 CodePen 스타일 정적 플레이그라운드
- [`hello-typescript`](topics/hello-typescript): TypeScript 함수, 직접 실행, 테스트, 빌드의 최소 예제
- [`i18n-runtime-sync`](topics/i18n-runtime-sync): Google Sheet에서 검증된 번역을 GitHub와 단일 Next.js Node 런타임에 반영하는 예제
- [`json-render-demo`](topics/json-render-demo): json-render(Generative UI)로 디자인 시스템 컴포넌트를 Catalog에 등록해 AI가 다이나믹한 UI를 생성하는 예제
- [`youtube-video-downloader`](topics/youtube-video-downloader): Chrome 확장 프로그램 + 로컬 yt-dlp 서버로 YouTube 영상을 화질 프리셋으로 다운로드하는 도구

`i18n-runtime-sync` 주제를 실행하려면 저장소 루트에서 다음 명령을 사용합니다.

```bash
pnpm --filter @js-something/i18n-runtime-sync test
pnpm --filter @js-something/i18n-runtime-sync dev
```

운영 연동과 Docker 배포 방법은 해당 주제의 [README](topics/i18n-runtime-sync/README.md)를 참고합니다. 다른 Next.js/next-intl 프로젝트로 구조를 옮길 때는 [범용 적용 가이드](topics/i18n-runtime-sync/docs/adoption-guide.md)를 사용합니다.
