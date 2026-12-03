"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { DEMO } from "@/lib/demo";

const MORE = [
    ["/notifications", "알림"],
    ["/routines", "루틴"],
    ["/goals", "목표"],
    ["/activities", "활동 기록"],
    ["/reviews", "주간 회고"],
    ["/memories", "기억"],
    ["/devices", "로그인한 기기"],
] as const;

const icon = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** 읽지 않은 알림 수. 로그인하지 않았으면 묻지 않는다 (홈은 로그인 없이도 열린다) */
function useUnreadCount() {
    const [count, setCount] = useState(0);
    useEffect(() => {
        try {
            if (!localStorage.getItem("token")) return;
        } catch {
            return;
        }
        apiFetch("/notifications?unread=true")
            .then((r) => r.json())
            .then((list: unknown[]) => setCount(list.length))
            .catch(() => {});
    }, []);
    return count;
}

export default function Home() {
    const unread = useUnreadCount();
    const unreadLabel = unread > 99 ? "99+" : String(unread);
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
            <div className="flex flex-1 flex-col items-center px-5 pt-7 pb-8">
                <header className="flex w-full items-center justify-between">
                    <span className="text-[15px] font-extrabold tracking-wider text-[#5b3ff0]">SOOPI</span>
                    <Link
                        href="/notifications"
                        aria-label={unread ? `알림, 읽지 않음 ${unreadLabel}개` : "알림"}
                        className="relative flex size-11 items-center justify-center rounded-full text-gray-900"
                    >
                        <svg width="22" height="22" viewBox="0 0 24 24" {...icon} strokeWidth={1.8}>
                            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
                            <path d="M10 20a2 2 0 0 0 4 0" />
                        </svg>
                        {unread > 0 && (
                            <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#5b3ff0] px-1 text-[10px] font-bold text-white">
                                {unreadLabel}
                            </span>
                        )}
                    </Link>
                </header>

                {/* 통화 화면의 원과 같은 그라데이션. 화면이 작으면 원도 줄어든다 */}
                <div className="relative mt-[clamp(1.5rem,7vh,3.5rem)] aspect-square w-[min(62vw,248px)] overflow-hidden rounded-full bg-[linear-gradient(180deg,#5b3ff0_0%,#8f79f6_30%,#cfc6f8_58%,#efecfb_80%,#fff_100%)] shadow-[0_0_0_12px_#f3f0ff]">
                    <Image src="/soopi.png" alt="수피" width={392} height={517} priority className="absolute -bottom-[4%] left-1/2 w-[68%] -translate-x-1/2" />
                </div>

                <h1 className="mt-9 text-center text-[26px] font-extrabold tracking-tight">무엇을 도와드릴까요?</h1>
                <p className="mt-2 text-center text-[15px] text-gray-600">연결한 뒤 &ldquo;수피야&rdquo; 하고 불러 주세요</p>

                <Link href="/voice" className="mt-8 flex h-15 w-full items-center justify-center gap-2.5 rounded-full bg-[#5b3ff0] text-[17px] font-bold text-white">
                    <svg width="22" height="22" viewBox="0 0 24 24" {...icon}>
                        <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
                        <path d="M19 11a7 7 0 0 1-14 0" />
                        <path d="M12 18v3" />
                    </svg>
                    수피와 연결하기
                </Link>
                <div className="mt-3 grid w-full grid-cols-2 gap-3">
                    <Link href="/chat" className="flex h-13 items-center justify-center gap-2 rounded-full bg-violet-50 text-[15px] font-bold text-violet-900">
                        <svg width="18" height="18" viewBox="0 0 24 24" {...icon}>
                            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
                        </svg>
                        채팅
                    </Link>
                    <Link href="/docs" className="flex h-13 items-center justify-center gap-2 rounded-full bg-violet-50 text-[15px] font-bold text-violet-900">
                        <svg width="18" height="18" viewBox="0 0 24 24" {...icon}>
                            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                            <path d="M14 3v5h5" />
                        </svg>
                        문서함
                    </Link>
                </div>

                {DEMO && (
                    <section aria-label="체험 가이드" className="mt-6 w-full rounded-3xl bg-violet-50 p-5 text-sm text-violet-950">
                        <h2 className="font-bold">30초 체험 가이드</h2>
                        <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
                            <li>&ldquo;수피와 연결하기&rdquo;를 누르고 &ldquo;수피야, 오늘 할 일 알려줘&rdquo;라고 말해 보세요</li>
                            <li>채팅에서 &ldquo;내 목표 어디까지 했어?&rdquo;를 보내 보세요</li>
                            <li>문서함에서 수피가 작성한 자기소개서 초안을 열어 보세요</li>
                        </ol>
                    </section>
                )}
            </div>

            <nav aria-label="전체 메뉴" className="rounded-t-[28px] bg-white px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgba(31,27,46,0.10)]">
                <h2 className="text-[15px] font-bold">전체 메뉴</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                    {MORE.map(([href, label]) => (
                        <Link key={href} href={href} className="flex h-11 items-center rounded-full border border-gray-200 px-4 text-sm font-medium text-gray-900">
                            {label}
                            {href === "/notifications" && unread > 0 && <span className="ml-1.5 font-bold text-[#5b3ff0]">{unreadLabel}</span>}
                        </Link>
                    ))}
                </div>
            </nav>
        </main>
    );
}
