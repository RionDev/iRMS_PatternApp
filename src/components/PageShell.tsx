import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { useAppAccess } from "@common/hooks/useAuth";
import type { ReactNode } from "react";
import { PATTERN_APP } from "../features";
import { usePatternNavItems } from "../navigation";

/** 패턴 앱 공통 틀 — 앱 권한 확인 + 왼쪽 메뉴 + 세로로 채우는 본문. 칸이 많은 표라 본문 폭 제한을 푼다. */
export function PageShell({ title, guide, children }: { title: string; guide?: GuideConfig; children: ReactNode }) {
  useAppAccess(PATTERN_APP);
  const sidebarItems = usePatternNavItems();
  return (
    <AppLayout title={title} appName="패턴" sidebarItems={sidebarItems} version={__APP_VERSION__} contentMaxWidth="none" guide={guide}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>{children}</div>
    </AppLayout>
  );
}
