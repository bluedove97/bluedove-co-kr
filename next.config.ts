import type { NextConfig } from 'next';

/**
 * 폰트 소스 — 빌드할 때 정한다 (기본값 cdn)
 * - cdn  : 마루부리 = 네이버 한글 CDN, 고운바탕 · IBM Plex Mono = Google Fonts   (npm run build / build:cdn)
 * - local: public/fonts/ 의 woff2 셀프 호스팅                                    (npm run build:local)
 * '@/styles/fonts.css' 를 import 하면 fonts-cdn.css / fonts-local.css 중 하나로 연결되고,
 * layout.tsx 는 process.env.FONT_SOURCE 로 <link>(preconnect · Google Fonts · preload) 를 고른다.
 * public/fonts/ 는 두 방식 모두 out/fonts/ 로 복사된다.
 */
const FONT_SOURCE = process.env.FONT_SOURCE === 'local' ? 'local' : 'cdn';

/**
 * 정적 빌드 설정
 * - npm run build → out/ 폴더에 순수 HTML/CSS/JS 생성 (Apache 웹호스팅에 FTP 업로드)
 * - trailingSlash: /developer/json/ → out/developer/json/index.html (기존 URL 구조 그대로 유지)
 */
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  env: { FONT_SOURCE },
  turbopack: {
    resolveAlias: {
      '@/styles/fonts.css': `./src/styles/fonts-${FONT_SOURCE}.css`,
    },
  },
};

export default nextConfig;
