import type { SidebarItem } from "@common/components/AppLayout";
import type { ReactNode } from "react";
import type { View } from "./stats/types/stats";
import type { Kind } from "./types/pattern";

const icon = (children: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const searchIcon = icon(
  <>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </>,
);
const statsIcon = icon(
  <>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </>,
);

/** 통계 하위 메뉴 — 경로 · 이름 (목업 그대로) */
export const STATS_PAGES = [
  { path: "/stats/register", label: "등록" },
  { path: "/stats/family", label: "패밀리" },
  { path: "/stats/sample", label: "근거 샘플" },
  { path: "/stats/deploy", label: "배포 · 예외" },
] as const;

interface NavOptions {
  canStats: boolean;
  /** 통계 보기 · 종류 — 메뉴에 쿼리로 붙여 화면을 옮겨도 그대로 둔다 */
  view: View;
  kind: Kind | null;
}

/** 패턴 앱 사이드바 — 통계 그룹은 stats 기능이 있을 때만 (실제 차단은 BE) */
export function navItems({ canStats, view, kind }: NavOptions): SidebarItem[] {
  const items: SidebarItem[] = [{ label: "패턴 검색", to: "/", icon: searchIcon }];
  if (canStats) {
    const q = `?view=${view}${kind ? `&kind=${kind}` : ""}`;
    items.push({ label: "통계", icon: statsIcon, children: STATS_PAGES.map((p) => ({ label: p.label, to: `${p.path}${q}` })) });
  }
  return items;
}
