import { Button } from "@common/components/Button";
import { Modal } from "@common/components/Modal";
import { useThemeStore } from "@common/stores/themeStore";
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

/** 흰 카드 (목업 .card) */
export function Card({ children, style, guide }: { children: ReactNode; style?: CSSProperties; guide?: string }) {
  const { theme } = useThemeStore();
  return (
    <div
      data-guide={guide}
      style={{
        background: theme.colors.surface,
        border: `1px solid ${theme.colors.border}`,
        borderRadius: theme.radius.md,
        padding: "18px 20px",
        marginBottom: "16px",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** 빨간 버튼 (예외 · 예외 시작 — 되돌릴 수 없는 일) */
export function DangerButton({ style, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { theme } = useThemeStore();
  return <Button {...props} style={{ backgroundColor: theme.colors.danger, ...style }} />;
}

export { Button };

/** 표 공통 모양 (목업 table · th · td) */
export function useTableStyles() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const table: CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: theme.fontSize.base, color: c.text };
  const th: CSSProperties = { color: c.textMuted, fontWeight: 500, textAlign: "left", padding: "8px", borderBottom: `1px solid ${c.border}`, whiteSpace: "nowrap" };
  const td: CSSProperties = { padding: "7px 8px", borderBottom: `1px solid ${c.border}`, verticalAlign: "middle" };
  return { table, th, td, theme };
}

export function Caption({ children }: { children: ReactNode }) {
  const { theme } = useThemeStore();
  return <p style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, margin: "8px 0 0" }}>{children}</p>;
}

/** 창 안 한 줄: 이름 | 입력 (목업 .f) */
export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  const { theme } = useThemeStore();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "110px minmax(0,1fr)", gap: "10px", alignItems: "center", marginBottom: "10px" }}>
      <label htmlFor={htmlFor} style={{ fontSize: theme.fontSize.base, color: theme.colors.text }}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function useInputStyle(): CSSProperties {
  const { theme } = useThemeStore();
  return {
    font: "inherit",
    fontSize: theme.fontSize.lg,
    border: `1px solid ${theme.colors.border}`,
    background: theme.colors.surface,
    color: theme.colors.text,
    padding: "7px 10px",
    borderRadius: "6px",
    width: "100%",
    boxSizing: "border-box",
  };
}

/** 예외 · 등록 창 — 공통 Modal + 본문 + 아래 버튼 줄. 도는 동안 바깥 클릭으로 닫히지 않게 */
export function Dialog({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot: ReactNode }) {
  const { theme } = useThemeStore();
  return (
    <Modal isOpen title={title} onClose={onClose} maxWidth={860} staticBackdrop>
      <div role="dialog" aria-label={title} style={{ width: "min(812px, 80vw)", color: theme.colors.text, fontSize: theme.fontSize.base }}>
        {children}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", borderTop: `1px solid ${theme.colors.border}`, marginTop: "16px", paddingTop: "12px" }}>
          {foot}
        </div>
      </div>
    </Modal>
  );
}

export function ErrorLine({ children }: { children: ReactNode }) {
  const { theme } = useThemeStore();
  if (!children) return null;
  return (
    <div role="alert" style={{ color: theme.colors.danger, fontSize: theme.fontSize.sm, margin: "8px 0" }}>
      {children}
    </div>
  );
}
