import type { MetadataRoute } from "next";

// 홈 화면에 추가했을 때 앱처럼 보이게 하는 정보(이름, 아이콘, 전체 화면 표시).
// 로그인 없이도 읽을 수 있어야 해서 src/proxy.ts의 로그인 확인 대상에서 제외한다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "가계부",
    short_name: "가계부",
    description: "직접 쓰는 가계부 웹앱",
    lang: "ko",
    start_url: "/",
    scope: "/",
    // 주소창 없이 앱처럼 전체 화면으로 연다.
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // 이모지는 가운데 안전 영역 안에 그려져 있어 둥글게 잘려도 모양이 유지된다.
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
