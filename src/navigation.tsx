import type { SidebarItem } from "@common/components/AppLayout";
import { useFeatures } from "@common/hooks/useFeatures";
import { useMemo } from "react";
import { PATTERN_APP, PatternFeature } from "./features";

const svg = (children: JSX.Element[]) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const searchIcon = svg([<circle key="a" cx="11" cy="11" r="8" />, <line key="b" x1="21" y1="21" x2="16.65" y2="16.65" />]);
const daemonIcon = svg([
  <line key="a" x1="4" y1="21" x2="4" y2="14" />,
  <line key="b" x1="4" y1="10" x2="4" y2="3" />,
  <line key="c" x1="12" y1="21" x2="12" y2="12" />,
  <line key="d" x1="12" y1="8" x2="12" y2="3" />,
  <line key="e" x1="20" y1="21" x2="20" y2="16" />,
  <line key="f" x1="20" y1="12" x2="20" y2="3" />,
  <line key="g" x1="1" y1="14" x2="7" y2="14" />,
  <line key="h" x1="9" y1="8" x2="15" y2="8" />,
  <line key="i" x1="17" y1="16" x2="23" y2="16" />,
]);

/** 왼쪽 메뉴 — 패턴 검색은 view, 데몬 관리는 daemon_view 로 보인다. 편집 버튼은 데몬 관리 화면에서 daemon_edit 로 따로 숨긴다. */
export function usePatternNavItems(): SidebarItem[] {
  const { can } = useFeatures(PATTERN_APP);
  return useMemo(() => {
    const items: SidebarItem[] = [];
    if (can(PatternFeature.VIEW)) items.push({ label: "패턴 검색", to: "/", icon: searchIcon });
    if (can(PatternFeature.DAEMON_VIEW)) items.push({ label: "데몬 관리", to: "/daemons", icon: daemonIcon });
    return items;
  }, [can]);
}
