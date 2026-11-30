import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import "./globals.css";

// 한글·영문·숫자를 모두 한 폰트로 그려 글자 모양이 섞이지 않게 한다. (가변 폰트라 굵기를 따로 지정하지 않는다.)
const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
  display: "swap",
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
      className={`${notoSansKr.variable} h-full antialiased`}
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
