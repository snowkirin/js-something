import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";

/**
 * json-render 카탈로그 정의.
 *
 * 디자인 시스템의 컴포넌트들을 AI가 조립할 수 있도록 등록하는 "어휘(vocabulary)"다.
 * - props: Zod 스키마 → AI가 넘길 수 있는 속성을 제한 (가드레일)
 * - slots: 자식 요소를 받을 수 있는 슬롯 이름 (children 조립 허용)
 * - description: LLM이 이 컴포넌트를 언제/어떻게 쓰는지 안내하는 힌트
 *
 * actions에는 AI가 트리거할 수 있는 "의도(intent)"를 선언한다.
 * 실제 구현(handler)은 registry에서 제공한다 (AI는 이름만 참조).
 */
export const catalog = defineCatalog(schema, {
  components: {
    Card: {
      props: z.object({
        title: z.string(),
        subtitle: z.string().nullable(),
      }),
      slots: ["default"],
      description: "콘텐츠를 그룹핑하는 컨테이너. 대시보드 섹션의 루트로 사용.",
    },
    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        format: z.enum(["currency", "percent", "number"]).nullable(),
      }),
      description: "단일 지표 값을 표시. KPI/핵심 수치를 보여줄 때 사용.",
    },
    Button: {
      props: z.object({
        label: z.string(),
        variant: z.enum(["primary", "secondary"]).nullable(),
      }),
      slots: [],
      description: "클릭 가능한 버튼.",
    },
    Alert: {
      props: z.object({
        message: z.string(),
        severity: z.enum(["info", "warning", "error", "success"]).nullable(),
      }),
      description: "사용자에게 중요 정보를 알리는 배너.",
    },
    BarChart: {
      props: z.object({
        title: z.string().nullable(),
        data: z.array(
          z.object({
            label: z.string(),
            value: z.number(),
          })
        ),
      }),
      description: "값을 막대 그래프로 시각화하는 차트.",
    },
  },
  actions: {
    refresh_data: {
      description: "모든 지표와 차트의 데이터를 새로고침한다.",
    },
    export_report: {
      description: "현재 대시보드를 PDF 리포트로 내보낸다.",
    },
  },
});

/** 카탈로그에서 AI 프롬프트 생성 예시용 함수 */
export function buildSystemPrompt(customRules: string[] = []) {
  return catalog.prompt({ customRules });
}

export type Catalog = typeof catalog;
