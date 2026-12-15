import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { useAppAccess } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { useEffect, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { PATTERN_APP, PatternFeature } from "../features";
import { navItems } from "../navigation";
import { preloadStatsPages } from "../stats/pages/lazy";
import { parseView } from "../stats/utils/view";
import { isKind } from "../utils/format";

/** 패턴 앱 공통 틀 — 앱 권한 확인 + 왼쪽 메뉴 + 세로로 채우는 본문. 칸이 많은 표라 본문 폭 제한을 푼다. */
export function PageShell({ title, guide, children }: { title: string; guide?: GuideConfig; children: ReactNode }) {
  useAppAccess(PATTERN_APP);
  const { can } = useFeatures(PATTERN_APP);
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const canStats = can(PatternFeature.STATS);
  useEffect(() => {
    if (canStats) preloadStatsPages();
  }, [canStats]);
  // 통계 화면의 보기 · 종류만 메뉴에 붙인다 (검색 화면의 kind 는 탭이라 붙이지 않는다)
  const onStats = pathname.startsWith("/stats");
  const kindParam = params.get("kind");
  const items = navItems({
    canStats,
    canExcept: can(PatternFeature.EXCEPT),
    canRegister: can(PatternFeature.REGISTER),
    view: parseView(params.get("view")), kind: onStats && isKind(kindParam) ? kindParam : null,
  });
  return (
    <AppLayout title={title} appName="패턴" sidebarItems={items} version={__APP_VERSION__} contentMaxWidth="none" guide={guide}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>{children}</div>
    </AppLayout>
  );
}
