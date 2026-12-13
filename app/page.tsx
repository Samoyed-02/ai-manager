"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/api";
import { DEMO } from "@/lib/demo";
import { dday, formatMinutes, Icon, ProgressBar, ThemeToggle } from "@/lib/ui";

// 목표·루틴은 위의 두 카드로 올렸다. 알림은 위쪽 종 버튼, 기억·기기는 맨 아래 작은 링크로 간다
const FOOT = [
    ["/memories", "기억"],
    ["/devices", "기기"],
] as const;
const BROWSE = [
    ["/activities", "활동 기록"],
    ["/reviews", "주간 회고"],
    ["/docs", "문서함"],
] as const;
const KIND_LABEL = { REMINDER: "알림", BRIEFING: "브리핑", REVIEW: "회고" } as const;
const SHOW = 3; // 카드마다 보여 줄 개수. 나머지는 "N개 더"로 넘긴다

type Routine = { id: string; title: string; kind: keyof typeof KIND_LABEL; time: string; enabled: boolean; nextRunAt: string };
type Goal = { id: string; title: string; weeklyTargetMinutes: number | null; thisWeekMinutes: number; daysLeft: number | null };

// 브라우저에서만 알 수 있는 값. 서버 렌더에서는 빈 값으로 두고, 화면에 붙은 뒤 채운다
const noSubscribe = () => () => {};
const hasToken = () => {
    try {
        return !!localStorage.getItem("token");
    } catch {
        return false;
    }
};
const todayLabel = () => new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
const dayTime = (iso: string) => new Date(iso).toLocaleString("ko-KR", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });

function useToday(signedIn: boolean) {
    const [unread, setUnread] = useState(0);
    // null = 아직 모름(불러오는 중·로그인 전). 빈 목록일 때만 "추가해 보세요"를 보여 준다
    const [routines, setRoutines] = useState<Routine[] | null>(null);
    const [goals, setGoals] = useState<Goal[] | null>(null);
    useEffect(() => {
        if (!signedIn) return;
        const get = (path: string) => apiFetch(path).then((r) => r.json());
        get("/notifications?unread=true")
            .then((list: unknown[]) => setUnread(list.length))
            .catch(() => {});
        get("/routines")
            .then((list: Routine[]) => setRoutines(list.filter((r) => r.enabled).sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt))))
            .catch(() => {});
        // 마감이 가까운 목표부터 (마감 없는 목표는 뒤로)
        get("/goals?status=ACTIVE")
            .then((list: Goal[]) => setGoals(list.sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity))))
            .catch(() => {});
    }, [signedIn]);
    return { unread, routines, goals };
}

function CardHead({ title, href, more }: { title: string; href: string; more: string }) {
    return (
        <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">{title}</h2>
            <Link href={href} className="-mr-2 flex min-h-11 items-center gap-0.5 px-2 text-[13px] font-medium text-accent">
                {more}
                <Icon name="chevron-right" size={14} />
            </Link>
        </div>
    );
}

function EmptyCta({ href, children }: { href: string; children: string }) {
    return (
        <Link href={href} className="mt-2 flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-sm font-bold text-accent">
            <Icon name="plus" size={16} />
            {children}
        </Link>
    );
}

export default function Home() {
    // 로그인했을 때만 서버에 묻는다 (홈은 로그인 없이도 열린다)
    const signedIn = useSyncExternalStore(noSubscribe, hasToken, () => false);
    const { unread, routines, goals } = useToday(signedIn);
    const date = useSyncExternalStore(noSubscribe, todayLabel, () => "");
    const router = useRouter();
    // 휴대폰 알림을 누르면 /?notification=<id>로 열린다(서버가 정한 주소). 채팅에서 그 알림으로 대화를 시작한다
    useEffect(() => {
        const id = new URLSearchParams(location.search).get("notification");
        if (id) router.replace(`/chat?notification=${encodeURIComponent(id)}`);
    }, [router]);
    const today = routines?.filter((r) => isToday(r.nextRunAt)) ?? [];
    const next = routines?.[0];

    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
            <div className="flex flex-1 flex-col px-5 pt-3 pb-32">
                <header className="flex items-center justify-between">
                    <span className="text-lg font-bold text-accent">수피</span>
                    <div className="flex items-center">
                        <ThemeToggle />
                        <Link href="/notifications" aria-label={unread ? `알림, 읽지 않음 ${unread}개` : "알림"} className="relative flex size-11 items-center justify-center rounded-full text-ink">
                            <Icon name="bell" size={22} strokeWidth={1.8} />
                            {unread > 0 && <span className="absolute top-2 right-2.5 size-2.5 rounded-full bg-accent ring-2 ring-page" />}
                        </Link>
                        <Link href="/settings" aria-label="설정" className="flex size-11 items-center justify-center rounded-full text-ink">
                            <Icon name="settings" size={22} strokeWidth={1.8} />
                        </Link>
                    </div>
                </header>

                <section className="mt-2 flex items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-col gap-1">
                        <p className="min-h-5 text-[13px] text-ink-2">{date}</p>
                        <h1 className="text-[22px] leading-[1.3] font-bold tracking-tight">무엇을 도와드릴까요?</h1>
                    </div>
                    {/* 통화 화면의 원과 같은 색 */}
                    <div className="soopi-circle relative size-20 shrink-0 overflow-hidden rounded-full">
                        <Image src="/soopi.png" alt="수피" width={392} height={517} priority className="absolute -bottom-[4%] left-1/2 w-[68%] -translate-x-1/2" />
                    </div>
                </section>

                {signedIn && (
                    <>
                        <section aria-label="오늘 남은 루틴" className="mt-5 rounded-[20px] bg-surface px-4 pt-2 pb-4">
                            <CardHead title="오늘 남은 루틴" href="/routines" more="루틴 관리" />
                            {routines?.length === 0 && <EmptyCta href="/routines">루틴 추가하기</EmptyCta>}
                            {today.length > 0 && (
                                <ul className="mt-1 flex flex-col">
                                    {today.slice(0, SHOW).map((r, i) => (
                                        <li key={r.id} className="flex items-center gap-4 border-b border-line-soft py-3 last:border-b-0 last:pb-0">
                                            <span className={`w-16 shrink-0 text-xl font-bold tabular-nums ${i === 0 ? "text-accent" : ""}`}>{r.time}</span>
                                            <div className="min-w-0">
                                                <p className="truncate text-[15px] font-bold">{r.title}</p>
                                                <p className="mt-0.5 text-[13px] text-ink-2">
                                                    {KIND_LABEL[r.kind]}
                                                    {i === 0 && " · 다음 차례"}
                                                </p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {today.length > SHOW && <p className="mt-2 text-[13px] text-ink-2">외 {today.length - SHOW}개</p>}
                            {today.length === 0 && next && (
                                <p className="mt-1 text-sm text-ink-2">
                                    오늘은 남은 루틴이 없어요. 다음은 <span className="font-bold text-ink">{dayTime(next.nextRunAt)}</span> {next.title}
                                </p>
                            )}
                        </section>

                        <section aria-label="진행 중인 목표" className="mt-3 rounded-[20px] bg-surface px-4 pt-2 pb-4">
                            <CardHead title="진행 중인 목표" href="/goals" more="목표 관리" />
                            {goals?.length === 0 && <EmptyCta href="/goals">목표 추가하기</EmptyCta>}
                            <ul className="flex flex-col gap-4">
                                {goals?.slice(0, SHOW).map((g) => {
                                    const target = g.weeklyTargetMinutes;
                                    const ratio = target ? g.thisWeekMinutes / target : 0;
                                    return (
                                        <li key={g.id}>
                                            <Link href="/goals" className="mt-1 block">
                                                <div className="flex items-baseline justify-between gap-3">
                                                    <p className="truncate text-[15px] font-bold">{g.title}</p>
                                                    {g.daysLeft != null && (
                                                        <span className={`shrink-0 text-[13px] font-bold ${g.daysLeft <= 3 ? "text-danger-fg" : "text-ink-2"}`}>{dday(g.daysLeft)}</span>
                                                    )}
                                                </div>
                                                {target ? (
                                                    <>
                                                        <ProgressBar value={ratio} tone={ratio >= 1 ? "success" : "brand"} className="mt-2 h-2.5" />
                                                        <p className="mt-1.5 text-[13px] text-ink-2">
                                                            이번 주 <span className="font-bold text-ink">{formatMinutes(g.thisWeekMinutes)}</span> / {formatMinutes(target)}
                                                            {ratio >= 1 && " · 달성"}
                                                        </p>
                                                    </>
                                                ) : (
                                                    <p className="mt-1 text-[13px] text-ink-2">이번 주 {formatMinutes(g.thisWeekMinutes)}</p>
                                                )}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                            {goals && goals.length > SHOW && <p className="mt-3 text-[13px] text-ink-2">외 {goals.length - SHOW}개</p>}
                        </section>
                    </>
                )}

                {DEMO && (
                    <section aria-label="체험 가이드" className="mt-5 rounded-[20px] bg-brand-subtle p-5 text-sm text-on-subtle">
                        <h2 className="font-bold">30초 체험 가이드</h2>
                        <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
                            <li>&ldquo;대화&rdquo;를 누르고 &ldquo;수피야, 오늘 할 일 알려줘&rdquo;라고 말해 보세요</li>
                            <li>채팅에서 &ldquo;내 목표 어디까지 했어?&rdquo;를 보내 보세요</li>
                            <li>문서함에서 수피가 작성한 자기소개서 초안을 열어 보세요</li>
                        </ol>
                    </section>
                )}

                <nav aria-labelledby="browse" className="mt-6">
                    <h2 id="browse" className="text-[13px] font-medium text-ink-2">
                        둘러보기
                    </h2>
                    <ul className="mt-1">
                        {(signedIn ? BROWSE : [["/goals", "목표"] as const, ["/routines", "루틴"] as const, ...BROWSE]).map(([href, label]) => (
                            <li key={href} className="border-b border-line-soft last:border-b-0">
                                <Link href={href} className="flex min-h-13 items-center gap-2 text-base">
                                    <span className="flex-1">{label}</span>
                                    <Icon name="chevron-right" size={18} className="text-ink-3" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="mt-4 flex gap-1 text-[13px] text-ink-2">
                    {(signedIn ? FOOT : [...FOOT, ["/login", "로그인"] as const]).map(([href, label]) => (
                        <Link key={href} href={href} className="flex min-h-11 items-center px-2 first:-ml-2">
                            {label}
                        </Link>
                    ))}
                </div>
            </div>

            {/* 한 손으로 누르기 쉽게 화면 아래에 둔다. 자주 쓰는 대화를 엄지 쪽(오른쪽)에 */}
            <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-md gap-3 bg-gradient-to-t from-page from-70% to-transparent px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <Link href="/chat" className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface text-[15px] font-bold text-ink">
                    <Icon name="message" size={18} />
                    채팅
                </Link>
                <Link href="/voice" className="flex h-14 flex-[2] items-center justify-center gap-2 rounded-full bg-brand text-base font-bold text-on-brand shadow-[0_8px_20px_var(--glow)]">
                    <Icon name="mic" size={20} />
                    대화
                </Link>
            </div>
        </main>
    );
}
