import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // 같은 네트워크의 폰에서 개발 서버(dev:phone)에 접속할 수 있게 사설 IP 대역을 허용한다.
  // 개발 모드에서만 적용되며 배포에는 영향이 없다.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*"],
  // 기능 확인용 서버를 개발 서버와 따로 띄울 때만 쓴다(빌드 산출물 폴더를 분리). 평소에는 기본값 .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // 개발 중 왼쪽 아래에 뜨는 Next.js 표시("N")가 하단 탭을 가려서 숨긴다.
  // 컴파일·런타임 오류는 이 설정과 무관하게 계속 화면에 표시된다.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
