import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BottomNav } from "@/components/bottom-nav";
import "./globals.css";

// Pretendard. 한글·영문·숫자를 모두 한 폰트로 그려 글자 모양이 섞이지 않는다.
// 굵기는 보통(400)·중간(500)·약간 굵게(600)·굵게(700) 네 가지를 싣는다. 숫자 폭을 맞추는 tnum(tabular-nums)도 들어 있다.
// 파일은 한글 완성형 중 KS X 1001의 2,350자와 라틴·기호·구두점 등만 남긴 부분 집합이라 원본(약 780KB)보다 작다.
// 부분 집합에 없는 아주 드문 한글은 아래 fallback 글꼴로 그려진다. 출처·라이선스는 src/app/fonts/README.md 참고.
const pretendard = localFont({
  src: [
    { path: "./fonts/Pretendard-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Pretendard-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Pretendard-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/Pretendard-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-pretendard",
  display: "swap",
  fallback: ["Apple SD Gothic Neo", "Malgun Gothic", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "가계부",
  description: "직접 쓰는 가계부 웹앱",
  // 아이폰에서 홈 화면에 추가한 뒤 주소창 없이 앱처럼 열리게 한다.
  appleWebApp: { capable: true, title: "가계부", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 아이폰 노치·홈 바 영역까지 화면을 쓰고, 하단 탭에서 안전 영역을 직접 비워 둔다.
  viewportFit: "cover",
  // 앱으로 열었을 때 상단 상태바 색(라이트·다크 기기 설정에 맞춤)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1115" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      data-theme="light"
      suppressHydrationWarning
      className={`${pretendard.variable} h-full antialiased`}
    >
      <head>
        {/* 저장된 테마를 화면이 그려지기 전에 적용해 깜빡임을 막는다. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {/* 하단 탭 높이(약 3.5rem)와 아이폰 하단 안전 영역만큼 여백을 둔다. */}
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6 md:max-w-6xl pb-[calc(6rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
        <BottomNav />
      </body>
    </html>
  );
}
