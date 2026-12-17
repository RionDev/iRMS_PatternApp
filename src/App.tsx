import { Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppCenterMessage } from '@common/components/AppCenterMessage';
import { LoginPage } from '@common/pages/LoginPage';
import { SignupPage } from '@common/pages/SignupPage';
import { useAuthStore } from '@common/stores/authStore';
import { PageShell } from './components/PageShell';
import { SearchPage } from './pages/SearchPage';
import { TachyonPage } from './tachyon/TachyonPage';
import { DeployPage, FamilyPage, RegisterPage, SamplePage } from './stats/pages/lazy';
import { DiagPage } from './tools/pages/DiagPage';
import { ExtractPage } from './tools/pages/ExtractPage';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    window.location.href = '/pattern/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
    return null;
  }
  return children;
}

/** 통계 화면(echarts)을 받는 동안에도 사이드바 · 헤더를 그대로 둔다 */
function StatsGuard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <RequireAuth>
      <Suspense
        fallback={
          <PageShell title={title}>
            <AppCenterMessage>통계 화면을 불러오는 중...</AppCenterMessage>
          </PageShell>
        }
      >
        {children}
      </Suspense>
    </RequireAuth>
  );
}

/** /stats → /stats/register (쿼리 유지) */
function ToRegister() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/stats/register', search }} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage signupUrl="/pattern/signup" defaultRedirect="/pattern/" />} />
      <Route path="/signup" element={<SignupPage loginUrl="/pattern/login" />} />
      <Route path="/" element={<RequireAuth><SearchPage /></RequireAuth>} />
      <Route path="/tachyon" element={<RequireAuth><TachyonPage /></RequireAuth>} />
      <Route path="/tools" element={<Navigate to="/tools/extract" replace />} />
      <Route path="/tools/extract" element={<RequireAuth><ExtractPage /></RequireAuth>} />
      <Route path="/tools/diag" element={<RequireAuth><DiagPage /></RequireAuth>} />
      <Route path="/stats" element={<ToRegister />} />
      <Route path="/stats/register" element={<StatsGuard title="등록"><RegisterPage /></StatsGuard>} />
      <Route path="/stats/family" element={<StatsGuard title="패밀리"><FamilyPage /></StatsGuard>} />
      <Route path="/stats/sample" element={<StatsGuard title="근거 샘플"><SamplePage /></StatsGuard>} />
      <Route path="/stats/deploy" element={<StatsGuard title="배포 · 예외"><DeployPage /></StatsGuard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
