import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// 공통 themeStore 가 import 시점에 matchMedia 를 부른다 — jsdom 에는 없다.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// globals 를 켜지 않아 testing-library 자동 정리가 없다 — 테스트마다 그린 것을 지운다
afterEach(() => cleanup());
