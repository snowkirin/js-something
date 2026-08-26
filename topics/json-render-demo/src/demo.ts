import { createSpecStreamCompiler, type Spec } from "@json-render/core";
import { catalog, buildSystemPrompt } from "./catalog/catalog";

/**
 * core 데모 — Node(tsx)로 실행 가능한 예시.
 *
 * 1. Catalog → AI 시스템 프롬프트 생성
 * 2. AI가 생성한 JSON 스펙을 SpecStream(JSON Patch 스트림)으로 점진적으로 컴파일
 * 3. 스펙을 카탈로그(가드레일)로 검증
 * 4. React 렌더러가 사용할 최종 스펙 출력
 */

function divider(title: string) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  ${title}`);
  console.log("=".repeat(60));
}

// 1) Catalog 기반 시스템 프롬프트 생성
divider("STEP 1 · 카탈로그 → AI 시스템 프롬프트");
const systemPrompt = buildSystemPrompt([
  "대시보드에서는 Card를 루트 요소로 사용한다.",
  "KPI는 Metric 컴포넌트로 표현한다.",
]);
console.log(systemPrompt);
console.log(`\n(프롬프트 길이: ${systemPrompt.length}자)`);

// 2) AI가 생성했다고 가정한 JSON 스펙 (flat element tree)
// 실제로는 LLM이 이 스펙을 SpecStream(JSON Patch 라인)으로 스트리밍한다.
const aiGeneratedSpec: Spec = {
  root: "card-1",
  elements: {
    "card-1": {
      type: "Card",
      props: { title: "매출 대시보드", subtitle: "2026년 3분기" },
      children: ["alert-1", "metrics-1", "chart-1", "button-1"],
      visible: [],
    },
    "alert-1": {
      type: "Alert",
      props: { message: "데이터는 1시간 전 기준으로 갱신되었습니다.", severity: "info" },
      children: [],
      visible: [],
    },
    "metrics-1": {
      type: "Metric",
      props: { label: "총 매출", value: "128450000", format: "currency" },
      children: [],
      visible: [],
    },
    "chart-1": {
      type: "BarChart",
      props: {
        title: "월별 매출",
        data: [
          { label: "7월", value: 41 },
          { label: "8월", value: 55 },
          { label: "9월", value: 47 },
        ],
      },
      children: [],
      visible: [],
    },
    "button-1": {
      type: "Button",
      props: { label: "리포트 내보내기", variant: "primary" },
      children: [],
      visible: [],
    },
  },
};

// 3) SpecStream으로 스트리밍 컴파일
// SpecStream은 RFC 6902 JSON Patch 라인들이 한 줄씩 이어진 형식이다.
// AI가 스펙을 구성하는 각 조각(patch)을 순차적으로 emit한다.
divider("STEP 2 · SpecStream으로 JSON 스펙 스트리밍 컴파일");
const specStreamLines = [
  '{"op":"add","path":"/root","value":"card-1"}',
  '{"op":"add","path":"/elements","value":{}}',
  '{"op":"add","path":"/elements/card-1","value":{"type":"Card","props":{"title":"매출 대시보드","subtitle":"2026년 3분기"},"children":["alert-1","metrics-1","chart-1","button-1"],"visible":[]}}',
  '{"op":"add","path":"/elements/alert-1","value":{"type":"Alert","props":{"message":"데이터는 1시간 전 기준으로 갱신되었습니다.","severity":"info"},"children":[],"visible":[]}}',
  '{"op":"add","path":"/elements/metrics-1","value":{"type":"Metric","props":{"label":"총 매출","value":"128450000","format":"currency"},"children":[],"visible":[]}}',
  '{"op":"add","path":"/elements/chart-1","value":{"type":"BarChart","props":{"title":"월별 매출","data":[{"label":"7월","value":41},{"label":"8월","value":55},{"label":"9월","value":47}]},"children":[],"visible":[]}}',
  '{"op":"add","path":"/elements/button-1","value":{"type":"Button","props":{"label":"리포트 내보내기","variant":"primary"},"children":[],"visible":[]}}',
];

const compiler = createSpecStreamCompiler<Spec>();
specStreamLines.forEach((line, i) => {
  // 실제로는 네트워크 청크가 순차 도착한다.
  const { result, newPatches } = compiler.push(line + "\n");
  console.log(`patch ${i + 1}/${specStreamLines.length} 수신 → 적용 패치 ${newPatches.length}개`);
  void result;
});

const finalSpec = compiler.getResult();
console.log("\n[완료] 최종 스펙 root:", finalSpec.root);
console.log("렌더링 요소:", Object.keys(finalSpec.elements).join(", "));
console.log("객체 일치(원본 vs 컴파일):", JSON.stringify(finalSpec) === JSON.stringify(aiGeneratedSpec));

// 4) 스펙 검증 (가드레일)
divider("STEP 3 · 스펙 검증 (카탈로그 가드레일)");
console.log("catalog.componentNames:", catalog.componentNames.join(", "));
console.log("catalog.actionNames:", catalog.actionNames.join(", "));
const validation = catalog.validate(finalSpec);
console.log("검증 통과:", validation.success);
if (!validation.success) {
  console.log("문제:", JSON.stringify(validation.error, null, 2));
}
console.log("\n(검증 실패 시 안전한 fallback UI로 대체됩니다 — 허용된 컴포넌트만 렌더링)");

divider("✅ 데모 완료");
console.log(
  "이제 Vite 브라우저 데모를 보려면:\n  pnpm --filter @js-something/json-render-demo vite"
);
