import type { GuideConfig } from '@common/components/GuideTour';

type Step = GuideConfig['steps'][number];

/** 네 화면 공통 앞 단계 — 메뉴 · 보기 · 종류 · 요약 */
const COMMON: Step[] = [
  { target: 'sidebar', title: '통계 메뉴', body: '등록 · 패밀리 · 근거 샘플 · 배포 · 예외 네 화면이 있습니다. 고른 보기와 종류는 화면을 옮겨도 그대로입니다.' },
  { target: 'stats-view', title: '보기', body: '오늘 · 일간 · 주간 · 월간 · 전체 중에 고릅니다. 급상승은 패밀리 화면에서 전주보다 크게 늘어난 패밀리를 보여 주고, 다른 화면은 주간 값을 보입니다.' },
  { target: 'stats-kind', title: '종류', body: '종류 전체 또는 HDB · MDB · IHB · LDB · HSB 하나만 골라 봅니다.' },
  { target: 'stats-kpi', title: '요약', body: '고른 기간의 주요 숫자입니다. 값이 없으면 0 이 아니라 — 로 보입니다.' },
];

const CSV: Step = { target: 'stats-csv', title: 'CSV', body: '카드마다 CSV 버튼으로 그 카드의 숫자를 그대로 내려받습니다. 파일 이름에 카드와 보기가 들어갑니다.' };

export function statsGuide(page: 'register' | 'family' | 'sample' | 'deploy', steps: Step[]): GuideConfig {
  return { id: `pattern/stats-${page}`, steps: [...COMMON, ...steps, CSV] };
}
