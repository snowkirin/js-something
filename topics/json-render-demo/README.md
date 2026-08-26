# json-render Demo

[**json-render**](https://github.com/vercel-labs/json-render) (Generative UI 프레임워크)를 실제 프로젝트에 적용하는 방식을 보여주는 예제입니다.

## 이 예제가 보여주는 것

디자인 시스템으로 만든 컴포넌트를 json-render `Catalog`에 등록하면, AI(LLM)가 그 컴포넌트만 조합해 다이나믹한 UI를 생성하는 전체 흐름을 다룹니다.

```
디자인 시스템 컴포넌트 → Catalog 등록 → (AI가) JSON 스펙 생성 → Renderer로 렌더링
```

- **가드레일**: AI는 등록된 컴포넌트·액션만 사용할 수 있습니다 (`catalog.validate`로 검증).
- **타입세이프**: props는 Zod 스키마로 제한되어 잘못된 속성이 걸러집니다.
- **스트리밍**: SpecStream(JSON Patch)으로 AI 응답을 점진적으로 렌더링합니다.

## 실행

```bash
# Node 데모 (카탈로그 → 프롬프트 → SpecStream → 검증)
pnpm demo

# React 브라우저 렌더링 데모 (http://localhost:5173)
pnpm vite
```

## 검증

```bash
pnpm typecheck   # 타입 체크
pnpm test        # 단위 테스트
```

## 파일 구조

```
src/
  catalog/
    catalog.ts     # Catalog 정의 (컴포넌트 props 스키마 + 액션 + 슬롯)
    registry.tsx   # Catalog → 디자인 시스템 컴포넌트 바인딩
  components/
    ui.tsx         # "디자인 시스템" 실제 UI 컴포넌트 (Card, Metric, Button...)
  specs.ts        # AI가 생성했다고 가정하는 JSON 스펙 (정적 + $state 동적)
  demo.ts         # Node core 데모
  App.tsx         # React 렌더러 데모
  main.tsx
test/
  catalog.test.ts # 카탈로그/프롬프트/SpecStream 테스트
```

## 적용 단계 정리

1. **Catalog** — `defineCatalog(schema, { components, actions })` 로 AI가 쓸 컴포넌트/액션을 선언.
2. **Registry** — `defineRegistry(catalog, { components, actions })` 로 Catalog 정의를 실제 디자인 시스템 컴포넌트와 바인딩.
3. **Prompt** — `catalog.prompt({ customRules })` 로 AI 시스템 프롬프트 생성.
4. **Stream** — LLM 응답을 `createSpecStreamCompiler`로 점진적으로 컴파일.
5. **Render** — `JSONUIProvider` + `<Renderer spec registry />` 로 안전하게 렌더링. `catalog.validate`로 검증.

> **보안/운영 참고**: 실제로는 체계적으로 유지관리하기 위해 `StateStore`(Zustand/Redux 등), `@json-render/shadcn`(36개 사전 컴포넌트), `@json-render/mcp`(Claude/Cursor 등 통합)를 함께 쓰는 것이 일반적입니다.
