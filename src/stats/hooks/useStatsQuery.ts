import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Kind } from '../../types/pattern';
import { isKind } from '../../utils/format';
import type { ApiView, View } from '../types/stats';
import { parseView, toApiView } from '../utils/view';

export interface StatsQuery {
  view: View;
  /** API 에 보낼 보기 (급상승 → 주간) */
  apiView: ApiView;
  /** null = 종류 전체 */
  kind: Kind | null;
  setView: (v: View) => void;
  setKind: (k: Kind | null) => void;
}

/** 보기 · 종류는 URL ?view=&kind= 에만 둔다. view 가 없거나 틀리면 week 로 replace */
export function useStatsQuery(): StatsQuery {
  const [params, setParams] = useSearchParams();
  const rawView = params.get('view');
  const view = parseView(rawView);
  const rawKind = params.get('kind');
  const kind = isKind(rawKind) ? rawKind : null;

  useEffect(() => {
    if (rawView !== view || (rawKind !== null && kind === null)) {
      const next = new URLSearchParams(params);
      next.set('view', view);
      if (kind === null) next.delete('kind');
      setParams(next, { replace: true });
    }
  }, [rawView, view, rawKind, kind, params, setParams]);

  const update = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      setParams(next);
    },
    [params, setParams],
  );
  const setView = useCallback((v: View) => update('view', v), [update]);
  const setKind = useCallback((k: Kind | null) => update('kind', k), [update]);

  return { view, apiView: toApiView(view), kind, setView, setKind };
}
