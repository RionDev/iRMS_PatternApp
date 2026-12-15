import { useThemeStore } from "@common/stores/themeStore";
import type { ReactNode } from "react";
import type { KeyState, RegisterKeyState, StepState } from "../types";
import { useTableStyles } from "./ui";

type Tone = "blue" | "red" | "green" | "amber" | "muted";

/** 상태 알약 (목업 .st) — 라이트는 연한 바탕 · 진한 글자, 다크는 반투명 바탕 · 밝은 글자 */
export function Pill({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  const { theme, isDarkMode } = useThemeStore();
  const c = theme.colors;
  const base = { blue: c.primary, red: c.danger, green: c.success, amber: c.warning, muted: c.textMuted }[tone];
  const light = { blue: ["#dbeafe", "#1e40af"], red: ["#fee2e2", "#991b1b"], green: ["#dcfce7", "#166534"], amber: ["#fef3c7", "#92400e"], muted: [c.surfaceMuted, c.textMuted] }[tone];
  const dark = { blue: "#93c5fd", red: "#fca5a5", green: "#86efac", amber: "#fcd34d", muted: c.textMuted }[tone];
  return (
    <span
      title={title}
      style={{
        fontSize: "11px",
        padding: "1px 7px",
        borderRadius: "10px",
        whiteSpace: "nowrap",
        background: isDarkMode ? (tone === "muted" ? c.surfaceMuted : `color-mix(in srgb, ${base} 22%, transparent)`) : light[0],
        color: isDarkMode ? dark : light[1],
      }}
    >
      {children}
    </span>
  );
}

const KEY_STATE: Record<KeyState, [Tone, string]> = {
  todo: ["blue", "예외할 것"],
  excepted: ["red", "예외됨"],
  except_only: ["red", "예외 키에만"],
  absent: ["muted", "DB 에 없음"],
  unknown: ["amber", "확인 못 함"],
};

export const KEY_STATE_LABEL: Record<KeyState, string> = Object.fromEntries(Object.entries(KEY_STATE).map(([k, v]) => [k, v[1]])) as Record<KeyState, string>;

export function KeyStateBadge({ state, diagname }: { state: KeyState; diagname?: string }) {
  const [tone, label] = KEY_STATE[state] ?? KEY_STATE.unknown;
  return (
    <Pill tone={tone} title={diagname}>
      {label}
    </Pill>
  );
}

const REG_STATE: Record<RegisterKeyState, [Tone, string]> = {
  register: ["green", "등록할 것"],
  registered: ["muted", "기등록"],
  conflict: ["amber", "진단명 충돌"],
  excepted: ["red", "예외됨"],
};

export function RegStateBadge({ state }: { state: RegisterKeyState }) {
  const [tone, label] = REG_STATE[state] ?? REG_STATE.registered;
  return <Pill tone={tone}>{label}</Pill>;
}

export const REG_STATE_LABEL: Record<RegisterKeyState, string> = Object.fromEntries(Object.entries(REG_STATE).map(([k, v]) => [k, v[1]])) as Record<RegisterKeyState, string>;

const STEP_MARK: Record<string, string> = { ok: "✓", run: "●", warn: "!", fail: "✕", skip: "—", wait: "" };

/** 단계 칸 — ✓ 끝 · ● 하는 중 · ! 경고 · ✕ 실패 · — 안 함 · 대기. 툴팁에 자세히 */
export function StepCell({ step }: { step?: StepState }) {
  const { td, theme } = useTableStyles();
  const c = theme.colors;
  if (!step) return <td style={{ ...td, color: c.textMuted, fontSize: "12px" }}>대기</td>;
  const color = { ok: c.success, run: c.primary, warn: c.warning, fail: c.danger, skip: c.textMuted, wait: c.textMuted }[step.state] ?? c.textMuted;
  const mark = STEP_MARK[step.state] ?? "";
  const text = step.state === "wait" && !step.detail ? "대기" : [mark, step.detail].filter(Boolean).join(" ");
  return (
    <td title={step.tip || undefined} style={{ ...td, color, fontSize: "12px", whiteSpace: "pre-line" }}>
      {text}
    </td>
  );
}
