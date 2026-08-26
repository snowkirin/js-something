import type { Spec } from "@json-render/react";

/**
 * AI가 생성했다고 가정하는 JSON 스펙.
 * 실제로는 LLM이 이 스펙을 스트리밍으로 생성하지만,
 * 여기서는 데모를 위해 고정된 스펙을 사용한다.
 * JSON Pointer 데이터 바인딩($state) 예시도 포함한다.
 * (각 element의 `visible: []`는 "항상 표시"를 뜻한다)
 */
export const dashboardSpec: Spec = {
  root: "card-1",
  elements: {
    "card-1": {
      type: "Card",
      props: { title: "매출 대시보드", subtitle: "2026년 3분기 실적" },
      children: ["alert-1", "metrics-1", "metrics-2", "metrics-3", "chart-1", "actions-1"],
      visible: [],
    },
    "alert-1": {
      type: "Alert",
      props: { message: "데이터는 10분 전 기준으로 자동 갱신됩니다.", severity: "info" },
      children: [],
      visible: [],
    },
    "metrics-1": {
      type: "Metric",
      props: { label: "총 매출", value: "128450000", format: "currency" },
      children: [],
      visible: [],
    },
    "metrics-2": {
      type: "Metric",
      props: { label: "전년 대비 성장률", value: "12.4", format: "percent" },
      children: [],
      visible: [],
    },
    "metrics-3": {
      type: "Metric",
      props: { label: "신규 고객", value: "1832", format: "number" },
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
    "actions-1": {
      type: "Button",
      props: { label: "리포트 내보내기", variant: "primary" },
      children: [],
      visible: [],
    },
  },
};

/**
 * 상태 데이터 바인딩($state)을 포함한 두 번째 예시 스펙.
 * props의 일부 값이 런타임 상태 모델에서 동적으로 채워진다.
 */
export const dynamicStateSpec: Spec = {
  root: "welcome-1",
  elements: {
    "welcome-1": {
      type: "Card",
      props: { title: { $state: "/user/welcome" }, subtitle: null },
      children: ["greet-1", "cta-1"],
      visible: [],
    },
    "greet-1": {
      type: "Metric",
      props: {
        label: "현재 접속 지역",
        value: { $state: "/user/location" },
        format: null,
      },
      children: [],
      visible: [],
    },
    "cta-1": {
      type: "Button",
      props: { label: "설정 열기", variant: "secondary" },
      children: [],
      visible: [],
    },
  },
};
