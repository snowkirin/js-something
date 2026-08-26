import type { ReactNode } from "react";

/**
 * "디자인 시스템"을 흉내낸 순수 React UI 컴포넌트 세트.
 * 실제 프로젝트에서는 여러분의 디자인 시스템 컴포넌트가 여기 들어온다.
 * json-render의 registry가 이 컴포넌트들을 Catalog 정의에 바인딩한다.
 */

export type MetricFormat = "currency" | "percent" | "number";

function formatValue(value: string, format: MetricFormat | null): string {
  const num = Number(value.replace(/[^\d.-]/g, ""));
  if (Number.isNaN(num)) return value;
  switch (format) {
    case "currency":
      return new Intl.NumberFormat("ko-KR", {
        style: "currency",
        currency: "KRW",
        maximumFractionDigits: 0,
      }).format(num);
    case "percent":
      return `${num.toFixed(1)}%`;
    case "number":
      return new Intl.NumberFormat("ko-KR").format(num);
    default:
      return value;
  }
}

export function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string | null;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        padding: "20px",
        backgroundColor: "#ffffff",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}
    >
      <h3 style={{ margin: 0, fontSize: "18px" }}>{title}</h3>
      {subtitle ? (
        <p style={{ margin: "4px 0 12px", color: "#64748b", fontSize: "14px" }}>
          {subtitle}
        </p>
      ) : null}
      <div>{children}</div>
    </div>
  );
}

export function Metric({
  label,
  value,
  format,
}: {
  label: string;
  value: string;
  format: MetricFormat | null;
}) {
  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "8px",
        backgroundColor: "#f8fafc",
      }}
    >
      <div style={{ fontSize: "13px", color: "#64748b" }}>{label}</div>
      <div style={{ fontSize: "24px", fontWeight: 700 }}>{formatValue(value, format)}</div>
    </div>
  );
}

export function Button({
  label,
  variant,
  onClick,
}: {
  label: string;
  variant: "primary" | "secondary" | null;
  onClick?: () => void;
}) {
  const isPrimary = variant === "primary" || variant === null;
  return (
    <button
      onClick={onClick}
      style={{
        padding: "8px 14px",
        borderRadius: "8px",
        border: isPrimary ? "none" : "1px solid #cbd5e1",
        backgroundColor: isPrimary ? "#2563eb" : "#ffffff",
        color: isPrimary ? "#ffffff" : "#0f172a",
        cursor: "pointer",
        fontSize: "14px",
        fontWeight: 600,
      }}
    >
      {label}
    </button>
  );
}

const severityColor: Record<string, string> = {
  info: "#3b82f6",
  warning: "#f59e0b",
  error: "#ef4444",
  success: "#22c55e",
};

export function Alert({
  message,
  severity,
}: {
  message: string;
  severity: "info" | "warning" | "error" | "success" | null;
}) {
  const sev = severity ?? "info";
  return (
    <div
      style={{
        padding: "12px 16px",
        borderRadius: "8px",
        borderLeft: `4px solid ${severityColor[sev]}`,
        backgroundColor: "#f8fafc",
        fontSize: "14px",
        color: "#334155",
      }}
    >
      {message}
    </div>
  );
}

export function BarChart({
  title,
  data,
}: {
  title: string | null;
  data: { label: string; value: number }[];
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div>
      {title ? (
        <div style={{ fontSize: "14px", fontWeight: 600, marginBottom: "8px" }}>
          {title}
        </div>
      ) : null}
      <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", height: "160px" }}>
        {data.map((d) => (
          <div key={d.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
            <div
              style={{
                width: "100%",
                maxWidth: "48px",
                height: `${(d.value / max) * 100}%`,
                minHeight: "4px",
                backgroundColor: "#2563eb",
                borderRadius: "4px 4px 0 0",
              }}
            />
            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "6px" }}>{d.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
