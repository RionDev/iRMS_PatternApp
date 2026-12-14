import type { SidebarItem } from "@common/components/AppLayout";
import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { useAppAccess } from "@common/hooks/useAuth";
import type { ReactNode } from "react";
import { PATTERN_APP } from "../features";

const searchIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const SIDEBAR: SidebarItem[] = [{ label: "패턴 검색", to: "/", icon: searchIcon }];

/** 패턴 앱 공통 틀 — 앱 권한 확인 + 왼쪽 메뉴 + 세로로 채우는 본문. 칸이 많은 표라 본문 폭 제한을 푼다. */
export function PageShell({ title, guide, children }: { title: string; guide?: GuideConfig; children: ReactNode }) {
  useAppAccess(PATTERN_APP);
  return (
    <AppLayout title={title} appName="패턴" sidebarItems={SIDEBAR} version={__APP_VERSION__} contentMaxWidth="none" guide={guide}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>{children}</div>
    </AppLayout>
  );
}
