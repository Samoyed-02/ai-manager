import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DEMO } from "@/lib/demo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {DEMO && (
          <p className="bg-[#5b3ff0] px-4 py-1.5 text-center text-xs text-white">
            데모 환경 · 예시 데이터, 30분마다 초기화 · 사용량 제한
          </p>
        )}
        {children}
      </body>
    </html>
  );
}
