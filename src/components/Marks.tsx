import { useThemeStore } from "@common/stores/themeStore";
import type { ReactNode } from "react";

export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

type Tone = "success" | "warning" | "muted";

/** 점 + 글자 배지 (예외 · 배포 중) */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const dot = tone === "success" ? c.success : tone === "warning" ? c.warning : c.textMuted;
  const bg = tone === "muted" ? c.surfaceMuted : `color-mix(in srgb, ${dot} ${tone === "warning" ? 18 : 12}%, transparent)`;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "5px",
        padding: "2px 8px",
        borderRadius: "999px",
        fontSize: theme.fontSize.sm,
        fontWeight: 500,
        whiteSpace: "nowrap",
        color: tone === "success" ? c.success : tone === "warning" ? c.text : c.textMuted,
        background: bg,
      }}
    >
      <span aria-hidden style={{ width: "6px", height: "6px", borderRadius: "50%", background: dot }} />
      {children}
    </span>
  );
}

/** 종류 · 영역 같은 짧은 꼬리표 (theme.md "토큰이 없는 값" Primary Soft · Tint). tone="exc" 는 예외 키 (주황) */
export function Tag({ children, tone }: { children: ReactNode; tone?: "exc" }) {
  const { theme, isDarkMode } = useThemeStore();
  const exc = tone === "exc";
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: theme.radius.sm,
        background: exc ? (isDarkMode ? "#451a03" : "#fef3c7") : isDarkMode ? "#172554" : "#eff6ff",
        color: exc ? (isDarkMode ? "#fcd34d" : "#92400e") : isDarkMode ? "#93c5fd" : "#1d4ed8",
        fontSize: theme.fontSize.sm,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

/** 해시 같은 hex 값 — 고정폭 */
export function Mono({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return <span style={{ fontFamily: MONO, fontSize: "12px", overflowWrap: wrap ? "anywhere" : undefined }}>{children}</span>;
}

/** 값이 없거나(-) 아닌 경우의 흐린 글자 */
export function Muted({ children }: { children: ReactNode }) {
  const { theme } = useThemeStore();
  return <span style={{ color: theme.colors.textMuted }}>{children}</span>;
}

/** 예/아니오 칸 — null 이면 '-' */
export function YesNo({ value, on, off, tone }: { value: boolean | null; on: string; off: string; tone: Tone }) {
  if (value == null) return <Muted>-</Muted>;
  return value ? <Badge tone={tone}>{on}</Badge> : <Muted>{off}</Muted>;
}
