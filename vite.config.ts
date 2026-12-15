/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import pkg from './package.json';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.API_PROXY_TARGET?.trim();

  return {
    base: '/pattern/',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [react()],
    resolve: {
      alias: {
        '@common': path.resolve(__dirname, 'common/src'),
      },
    },
    server: {
      port: 3006,
      host: '0.0.0.0',
      proxy: proxyTarget
        ? {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
            },
          }
        : undefined,
    },
    test: {
      // 통계 화면 테스트(jsdom)용 — 공통 themeStore 가 import 시 matchMedia 를 부른다
      setupFiles: ['./src/stats/test/setup.ts'],
    },
  };
});
