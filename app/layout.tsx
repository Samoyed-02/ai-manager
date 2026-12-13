import type { Metadata, Viewport } from "next";
import { Geist_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";
import { DEMO } from "@/lib/demo";
import { WheelMenu } from "@/lib/wheel";

// 한글 글꼴은 파일이 커서 미리 받지 않는다(preload). 화면에 쓰인 글자 구간만 받아 온다
const plexKr = IBM_Plex_Sans_KR({
  variable: "--font-plex-kr",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 휴대폰에서 화면 확대를 막는다(입력란을 누를 때의 자동 확대 포함)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "AI 매니저",
  description: "Gemini + Claude 개인 AI 매니저",
  appleWebApp: {
    capable: true,
    title: "AI 매니저",
    statusBarStyle: "default",
  },
};

const THEME_SCRIPT = `(function(){try{var m=matchMedia("(prefers-color-scheme: dark)");var f=function(){document.documentElement.dataset.theme=localStorage.getItem("theme")||(m.matches?"dark":"light")};f();m.addEventListener("change",f)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      data-theme="light"
      suppressHydrationWarning
      className={`${plexKr.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* 첫 화면 전에 테마를 정한다. 저장한 값(홈의 테마 버튼)이 없으면 기기 설정을 따라간다 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {DEMO && (
          <p className="bg-brand px-4 py-1.5 text-center text-xs text-on-brand">
            데모 환경 · 예시 데이터, 30분마다 초기화 · 사용량 제한
          </p>
        )}
        {children}
        <WheelMenu />
      </body>
    </html>
  );
}
