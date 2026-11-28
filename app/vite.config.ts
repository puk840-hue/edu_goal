/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages 주소(https://<owner>.github.io/edu_goal/)에 맞춘 기본 경로.
// 다른 곳에 올릴 때는 BASE_PATH 환경 변수로 바꾼다.
const base = process.env.BASE_PATH ?? '/edu_goal/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: '성취기준 수업·평가 도우미',
        short_name: '성취기준 도우미',
        description: '2022 개정 초등 성취기준으로 수업을 계획하고 평가·성취를 기록하는 교사용 앱',
        lang: 'ko',
        theme_color: '#2f5d8a',
        background_color: '#f6f7f9',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1600 },
  server: {
    fs: { allow: ['..'] },
  },
  test: {
    environment: 'node',
  },
});
