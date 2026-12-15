import { lazy } from 'react';

/**
 * 통계 화면은 echarts(약 600KB)가 커서 따로 받는다.
 * 같은 import 함수를 preload 와 lazy 가 함께 써서, 미리 받아 두면 화면 전환 때 기다리지 않는다.
 */
const loadRegister = () => import('./RegisterPage');
const loadFamily = () => import('./FamilyPage');
const loadSample = () => import('./SamplePage');
const loadDeploy = () => import('./DeployPage');

export const RegisterPage = lazy(() => loadRegister().then((m) => ({ default: m.RegisterPage })));
export const FamilyPage = lazy(() => loadFamily().then((m) => ({ default: m.FamilyPage })));
export const SamplePage = lazy(() => loadSample().then((m) => ({ default: m.SamplePage })));
export const DeployPage = lazy(() => loadDeploy().then((m) => ({ default: m.DeployPage })));

let preloaded = false;

/** 통계 권한이 있는 사용자가 다른 화면에 있을 때 브라우저가 한가하면 미리 받아 둔다 */
export function preloadStatsPages(): void {
  if (preloaded) return;
  preloaded = true;
  const run = () => {
    void Promise.all([loadRegister(), loadFamily(), loadSample(), loadDeploy()]).catch(() => {
      preloaded = false; // 실패하면 다음 기회에 다시
    });
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1000);
}
