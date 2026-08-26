import { defineRegistry } from "@json-render/react";
import { catalog } from "../catalog/catalog";
import { Alert, BarChart, Button, Card, Metric } from "../components/ui";

/**
 * Registry: Catalog 정의(what)를 실제 디자인 시스템 컴포넌트(how)로 바인딩한다.
 *
 * 각 컴포넌트 함수는 `({ props, children, emit })`를 받는다.
 * - props: Catalog의 Zod 스키마에 따라 타입 추론됨 (타입세이프)
 * - children: 해당 슬롯으로 렌더된 자식 요소
 * - emit: "press" 같은 이벤트를 발생시켜 렌더러에 전달
 */
export const { registry, executeAction } = defineRegistry(catalog, {
  components: {
    Card: ({ props, children }) => (
      <Card title={props.title} subtitle={props.subtitle}>
        {children}
      </Card>
    ),
    Metric: ({ props }) => (
      <Metric label={props.label} value={props.value} format={props.format} />
    ),
    Button: ({ props, emit }) => (
      <Button label={props.label} variant={props.variant} onClick={() => emit("press")} />
    ),
    Alert: ({ props }) => <Alert message={props.message} severity={props.severity} />,
    BarChart: ({ props }) => <BarChart title={props.title} data={props.data} />,
  },
  actions: {
    refresh_data: async () => {
      console.log("[registry] refresh_data action fired");
    },
    export_report: async () => {
      console.log("[registry] export_report action fired");
    },
  },
});

export type Registry = typeof registry;
