import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '@common/pages/LoginPage';
import { SignupPage } from '@common/pages/SignupPage';
import { useAuthStore } from '@common/stores/authStore';
import { DaemonsPage } from './pages/DaemonsPage';
import { SearchPage } from './pages/SearchPage';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    window.location.href = '/pattern/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
    return null;
  }
  return children;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage signupUrl="/pattern/signup" defaultRedirect="/pattern/" />} />
      <Route path="/signup" element={<SignupPage loginUrl="/pattern/login" />} />
      <Route path="/" element={<RequireAuth><SearchPage /></RequireAuth>} />
      <Route path="/daemons" element={<RequireAuth><DaemonsPage /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
