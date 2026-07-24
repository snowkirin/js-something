# pnpm 주제형 모노레포 설계

## 목표

이 저장소를 각 폴더가 하나의 주제를 담고 독립적으로 실행되는 TypeScript 모노레포로 구성한다. 루트는 pnpm 워크스페이스 탐색과 일괄 명령만 담당하고, 각 주제는 자체 의존성, TypeScript 설정, 소스, 테스트, 실행 명령을 소유한다.

## 범위

초기 구성은 다음을 포함한다.

- pnpm 10 기반 워크스페이스
- `topics/*` 주제 탐색 규칙
- 전체 주제를 대상으로 하는 루트 빌드, 테스트, 타입 검사, 정리 명령
- 독립 실행 가능한 `topics/hello-typescript` 샘플
- 설치, 실행, 주제 추가 절차를 설명하는 루트 README
- 의존성과 생성물을 제외하는 Git 설정

공통 설정 패키지, Turborepo 같은 별도 작업 실행기, 배포 파이프라인, 애플리케이션 프레임워크는 초기 범위에 포함하지 않는다.

## 런타임 및 도구 기준

- Node.js: 22 이상
- pnpm: 10.x
- 언어: TypeScript, strict 모드
- 모듈 시스템: ESM
- 테스트: Node.js 내장 `node:test`
- 개발 실행: `tsx`
- 컴파일: `tsc`
- Node.js 타입 선언: 최소 런타임과 일치하는 `@types/node` 22.x

루트 `package.json`은 `packageManager`와 `engines`로 도구 기준을 명시한다. 각 주제는 실행에 필요한 `typescript`, `tsx`, `@types/node`를 자체 `devDependencies`에 선언한다.

## 저장소 구조

```text
js-something/
├── package.json
├── pnpm-workspace.yaml
├── .gitignore
├── .npmrc
├── README.md
└── topics/
    └── hello-typescript/
        ├── package.json
        ├── tsconfig.json
        ├── src/
        │   └── index.ts
        └── test/
            └── index.test.ts
```

`pnpm-workspace.yaml`은 `topics/*`만 워크스페이스 패키지로 인식한다. `tsx`의 전이 의존성인 `esbuild`는 설치 스크립트 없이도 샘플 실행이 검증되므로 `ignoredBuiltDependencies`에 명시해 실행 권한을 부여하지 않고 반복 경고를 방지한다. 각 주제의 패키지 이름은 `@js-something/<주제명>` 형식을 사용하고 외부 배포를 방지하기 위해 `private: true`를 설정한다.

## 책임과 경계

### 루트

루트는 다음 책임만 가진다.

- 워크스페이스 패키지 검색
- 전체 주제에 대한 재귀 명령 위임
- 지원 런타임과 패키지 매니저 버전 명시
- 저장소 사용법 문서화

루트에는 공유 런타임 코드나 공유 TypeScript 설정을 두지 않는다.

### 주제 폴더

각 `topics/<주제명>` 폴더는 다음을 자체 소유한다.

- `package.json`과 의존성
- `tsconfig.json`
- 소스와 테스트
- 개발, 빌드, 실행, 테스트, 타입 검사, 정리 명령

한 주제의 내부 구현이나 의존성 변경은 다른 주제의 실행 계약에 영향을 주지 않아야 한다. 주제 간 패키지 의존성은 초기 구성에서 만들지 않는다.

## 명령 계약

루트 명령은 pnpm의 재귀 실행과 `--if-present`를 사용한다.

| 명령 | 동작 |
| --- | --- |
| `pnpm build` | 모든 주제에서 존재하는 `build` 스크립트 실행 |
| `pnpm test` | 모든 주제에서 존재하는 `test` 스크립트 실행 |
| `pnpm typecheck` | 모든 주제에서 존재하는 `typecheck` 스크립트 실행 |
| `pnpm clean` | 모든 주제에서 존재하는 `clean` 스크립트 실행 |

특정 주제는 `pnpm --filter @js-something/<주제명> <명령>`으로 실행한다.

샘플 주제는 다음 명령을 제공한다.

| 명령 | 동작 |
| --- | --- |
| `pnpm dev` | `tsx`로 `src/index.ts` 직접 실행 |
| `pnpm build` | `tsc`로 `dist/` 생성 |
| `pnpm start` | 빌드된 `dist/src/index.js` 실행 |
| `pnpm test` | `tsx --test`로 TypeScript 테스트 실행 |
| `pnpm typecheck` | `tsc --noEmit`으로 타입 검사 |
| `pnpm clean` | `dist/` 삭제 |

## 샘플 동작

`hello-typescript`는 이름을 받아 인사 문자열을 반환하는 `greet(name)` 함수를 내보낸다. 파일을 직접 실행하면 기본 이름을 사용한 인사를 표준 출력에 기록한다. 테스트는 `greet`의 반환값을 검증해 샘플이 단순한 출력 예제가 아니라 가져와 검증할 수 있는 TypeScript 모듈임을 보여준다.

샘플은 환경 변수, 네트워크, 데이터베이스, 외부 서비스에 의존하지 않는다. 따라서 설치 후 로컬에서 결정적으로 실행되어야 한다.

## 오류 처리

- Node.js 또는 pnpm 버전이 기준에 맞지 않으면 패키지 메타데이터가 요구 버전을 알려준다.
- 주제에 특정 루트 명령이 없더라도 `--if-present`로 전체 실행을 중단하지 않는다.
- TypeScript 컴파일 오류와 테스트 실패는 해당 명령의 비정상 종료 코드로 그대로 전달한다.
- 샘플에는 외부 입력이나 복구 가능한 런타임 오류가 없으므로 별도 오류 추상화를 추가하지 않는다.

## 문서화

루트 README는 다음 흐름으로 작성한다.

1. 저장소 목적과 구조
2. 필수 도구 버전
3. 설치 방법
4. 전체 워크스페이스 명령
5. 특정 주제 실행 방법
6. 새 주제 추가 규칙

새 주제 추가 지침은 `topics/<kebab-case-name>` 폴더, `@js-something/<kebab-case-name>` 패키지명, 독립 `package.json`과 `tsconfig.json`, 표준 스크립트 계약을 명시한다.

## 검증 기준

초기 구성이 완료되려면 깨끗한 체크아웃에서 다음 순서가 모두 성공해야 한다.

1. `pnpm install`
2. `pnpm typecheck`
3. `pnpm test`
4. `pnpm build`
5. `pnpm --filter @js-something/hello-typescript start`

마지막 명령은 결정적인 인사 문자열을 출력해야 한다. `node_modules/`, `dist/`, 로그, 운영체제 및 편집기 임시 파일은 Git 추적 대상에서 제외되어야 한다.

## 향후 확장 원칙

주제 수와 작업 시간이 실제로 증가하기 전에는 캐시 작업 실행기나 공유 설정 패키지를 추가하지 않는다. 반복이 유지보수 문제로 확인되면 별도 설계를 통해 공통 설정 또는 작업 실행기를 검토한다. 초기 구조는 주제 독립성과 이해 용이성을 우선한다.
