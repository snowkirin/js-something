import { useState, type CSSProperties } from "react";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { registry } from "./catalog/registry";
import { catalog } from "./catalog/catalog";
import { dashboardSpec, dynamicStateSpec } from "./specs";

/**
 * json-render 데모 앱.
 * AI가 생성한 JSON 스펙을 디자인 시스템 컴포넌트로 렌더링한다.
 */
export function App() {
  const [specName, setSpecName] = useState<"static" | "dynamic">("static");
  const currentSpec = specName === "static" ? dashboardSpec : dynamicStateSpec;

  return (
    <div
      style={{
        maxWidth: 720,
        margin: "40px auto",
        padding: "0 16px",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, margin: 0 }}>Generative UI · json-render 데모</h1>
          <p style={{ color: "#64748b", margin: "4px 0 0" }}>
            AI가 생성한 JSON 스펙 → 디자인 시스템 컴포넌트로 렌더링
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setSpecName("static")} style={tabStyle(specName === "static")}>
            정적 스펙
          </button>
          <button onClick={() => setSpecName("dynamic")} style={tabStyle(specName === "dynamic")}>
            동적 스펙 ($state)
          </button>
        </div>
      </div>

      <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>
        catalog: {catalog.componentNames.join(" · ")}
      </div>

      <JSONUIProvider
        registry={registry}
        initialState={{ user: { welcome: "안녕하세요! 데이터메이커 워크스페이스", location: "Seoul" } }}
        handlers={{
          refresh_data: async () => console.log("refresh_data"),
          export_report: async () => console.log("export_report"),
        }}
      >
        <Renderer spec={currentSpec} registry={registry} />
      </JSONUIProvider>

      <p style={{ fontSize: 12, color: "#cbd5e1", marginTop: 32 }}>
        이 UI는 전부 JSON 스펙으로만 정의되었습니다. AI가 같은 카탈로그로 다른 UI를 무한히 생성할 수
        있습니다.
      </p>
    </div>
  );
}

function tabStyle(active: boolean): CSSProperties {
  return {
    padding: "6px 12px",
    borderRadius: 6,
    border: active ? "1px solid #2563eb" : "1px solid #e2e8f0",
    backgroundColor: active ? "#eff6ff" : "#ffffff",
    color: active ? "#2563eb" : "#64748b",
    cursor: "pointer",
  };
}
