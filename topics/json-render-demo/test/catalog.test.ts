import { test } from "node:test";
import assert from "node:assert/strict";
import { createSpecStreamCompiler, type Spec } from "@json-render/core";
import { catalog } from "../src/catalog/catalog";

test("카탈로그에 컴포넌트와 액션이 등록되어 있다", () => {
  const componentNames = [...catalog.componentNames].sort();
  assert.deepEqual(componentNames, ["Alert", "BarChart", "Button", "Card", "Metric"]);

  const actionNames = [...catalog.actionNames].sort();
  assert.deepEqual(actionNames, ["export_report", "refresh_data"]);
});

test("카탈로그에서 AI 시스템 프롬프트를 생성할 수 있다", () => {
  const prompt = catalog.prompt({ customRules: ["Card를 루트로 사용한다."] });
  assert.ok(prompt.includes("Card"));
  assert.ok(prompt.includes("Metric"));
  assert.ok(prompt.length > 0);
});

test("SpecStream이 JSON Patch 스트림을 점진적으로 컴파일한다", () => {
  // SpecStream 형식: RFC 6902 JSON Patch 라인들이 한 줄씩 이어진 스트림.
  // AI가 spec을 구성하기 위해 emit하는 페이로드다.
  const stream = [
    '{"op":"add","path":"/root","value":"card-1"}',
    '{"op":"add","path":"/elements","value":{}}',
    '{"op":"add","path":"/elements/card-1","value":{"type":"Card","props":{"title":"대시보드","subtitle":null},"children":["metric-1"]}}',
    '{"op":"add","path":"/elements/metric-1","value":{"type":"Metric","props":{"label":"매출","value":"1000","format":"currency"},"children":[]}}',
  ].join("\n");

  const compiler = createSpecStreamCompiler<Spec>();
  const { newPatches } = compiler.push(stream);
  assert.ok(newPatches.length > 0, "패치가 하나 이상 적용되어야 한다");

  const result = compiler.getResult();
  assert.equal(result.root, "card-1");
  assert.equal(result.elements["card-1"]!.type, "Card");
  assert.equal(result.elements["metric-1"]!.props.label, "매출");
});
