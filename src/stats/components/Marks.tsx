import { useThemeStore } from '@common/stores/themeStore';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** 카테고리 꼬리표 (목업 .tag) */
export function CatTag({ children }: { children: ReactNode }) {
  const { theme, isDarkMode } = useThemeStore();
  return (
    <span style={{ fontSize: '11px', background: isDarkMode ? '#1e2a44' : '#eef3ff', color: theme.colors.primary, padding: '1px 6px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

/** "새" 꼬리표 (목업 .new) */
export function NewTag() {
  return <span style={{ fontSize: '11px', background: '#fde68a', color: '#78350f', padding: '1px 6px', borderRadius: '4px', marginLeft: '4px' }}>새</span>;
}

/** 패턴 검색으로 가는 글자 링크 */
export function SearchLink({ to, children }: { to: string; children: ReactNode }) {
  const { theme } = useThemeStore();
  return (
    <Link to={to} style={{ color: theme.colors.primary }}>
      {children}
    </Link>
  );
}
