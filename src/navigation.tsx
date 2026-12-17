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

const toolsIcon = icon(
  <>
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </>,
);

/** 패턴 검색 하위 메뉴 — Photon 패턴(지금 검색 화면, 주소 / 그대로 — 샘플 앱 링크 · 즐겨찾기) · Tachyon 패턴(/tachyon) */
export const SEARCH_PAGES = [
  { path: "/", label: "Photon 패턴" },
  { path: "/tachyon", label: "Tachyon 패턴" },
] as const;

/** 예외 · 등록 하위 메뉴 — 키 추출(except 또는 register), 진단명 예외(except) */
export const TOOLS_PAGES = [
  { path: "/tools/extract", label: "키 추출" },
  { path: "/tools/diag", label: "진단명 예외" },
] as const;

/** 통계 하위 메뉴 — 경로 · 이름 (목업 그대로) */
export const STATS_PAGES = [
  { path: "/stats/register", label: "등록" },
  { path: "/stats/family", label: "패밀리" },
  { path: "/stats/sample", label: "근거 샘플" },
  { path: "/stats/deploy", label: "배포 · 예외" },
] as const;

interface NavOptions {
  canStats: boolean;
  canExcept: boolean;
  canRegister: boolean;
  /** 통계 보기 · 종류 — 메뉴에 쿼리로 붙여 화면을 옮겨도 그대로 둔다 */
  view: View;
  kind: Kind | null;
}

/** 패턴 앱 사이드바 — 예외 · 등록 그룹은 except 또는 register, 통계 그룹은 stats 기능이 있을 때만 (실제 차단은 BE) */
export function navItems({ canStats, canExcept, canRegister, view, kind }: NavOptions): SidebarItem[] {
  const items: SidebarItem[] = [{ label: "패턴 검색", icon: searchIcon, children: SEARCH_PAGES.map((p) => ({ label: p.label, to: p.path })) }];
  if (canExcept || canRegister) {
    const pages = TOOLS_PAGES.filter((p) => p.path !== "/tools/diag" || canExcept);
    items.push({ label: "예외 · 등록", icon: toolsIcon, children: pages.map((p) => ({ label: p.label, to: p.path })) });
  }
  if (canStats) {
    const q = `?view=${view}${kind ? `&kind=${kind}` : ""}`;
    items.push({ label: "통계", icon: statsIcon, children: STATS_PAGES.map((p) => ({ label: p.label, to: `${p.path}${q}` })) });
  }
  return items;
}
