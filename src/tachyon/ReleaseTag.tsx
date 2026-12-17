import { useThemeStore } from "@common/stores/themeStore";

/** 패턴 상태 꼬리표 — 등록 파랑 · 예외 주황 · 그 밖 회색 (목업 ①) */
export function ReleaseTag({ state, name }: { state: number; name: string }) {
  const { theme, isDarkMode } = useThemeStore();
  const reg = state === 1 || state === 2;
  const exc = state === 3 || state === 4;
  const bg = reg ? (isDarkMode ? "#172554" : "#eff6ff") : exc ? (isDarkMode ? "#451a03" : "#fef3c7") : theme.colors.surfaceMuted;
  const fg = reg ? (isDarkMode ? "#93c5fd" : "#1d4ed8") : exc ? (isDarkMode ? "#fcd34d" : "#92400e") : theme.colors.textMuted;
  return (
    <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: theme.radius.sm, background: bg, color: fg, fontSize: theme.fontSize.sm, whiteSpace: "nowrap" }}>
      {name}
    </span>
  );
}
