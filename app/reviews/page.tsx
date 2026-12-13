"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { apiFetch, splitErrors } from "@/lib/api";
import { ACTIVITY_CATEGORIES, type ActivityCategory, EmptyText, ErrorText, Icon, Page, ProgressBar, proseClass, useList } from "@/lib/ui";

type Summary = { id: string; periodStart: string; periodEnd: string; createdAt: string };
// 서버 ReviewService.toJson 형식
type Stats = {
    categories?: { category: ActivityCategory; minutes: number; previous_minutes: number; count: number }[];
    goals?: { title: string; minutes: number; weekly_target_minutes: number | null }[];
    days_without_logs?: number;
    tasks_done?: number;
};
type Review = Summary & { stats: Stats; content: string };

/** "2025-12-07" → "12월 7일" */
const day = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
/** 260 → "4h 20m" */
const short = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);

const navButton = "flex size-11 items-center justify-center rounded-full bg-surface text-ink disabled:opacity-40";

export default function ReviewsPage() {
    const list = useList<Summary>("/reviews");
    // 최신 주가 0번
    const weeks = [...(list.items ?? [])].sort((a, b) => b.periodStart.localeCompare(a.periodStart));
    const [index, setIndex] = useState(0);
    const [review, setReview] = useState<Review | null>(null);
    const [error, setError] = useState("");
    const id = weeks[index]?.id;

    useEffect(() => {
        if (!id) return;
        let stale = false;
        apiFetch(`/reviews/${id}`)
            .then((r) => r.json())
            .then((r: Review) => {
                if (stale) return;
                setReview(r);
                setError("");
            })
            .catch((e) => !stale && setError(splitErrors(e, []).form));
        return () => {
            stale = true;
        };
    }, [id]);

    const s = review && review.id === id ? review.stats : null;

    return (
        <Page title="주간 회고">
            <ErrorText>{error || list.error}</ErrorText>
            {list.items?.length === 0 && <EmptyText>아직 회고가 없어요. 루틴에서 회고 루틴을 만들면 쌓여요.</EmptyText>}
            {weeks[index] && (
                <div className="flex items-center justify-between px-1">
                    <button onClick={() => setIndex(index + 1)} disabled={index >= weeks.length - 1} aria-label="이전 주" className={navButton}>
                        <Icon name="chevron-left" size={18} />
                    </button>
                    <p className="text-[15px] font-bold">
                        {day(weeks[index].periodStart)} – {day(weeks[index].periodEnd)}
                    </p>
                    <button onClick={() => setIndex(index - 1)} disabled={index === 0} aria-label="다음 주" className={navButton}>
                        <Icon name="chevron-right" size={18} />
                    </button>
                </div>
            )}

            {s && review && (
                <>
                    {s.categories && s.categories.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                            {s.categories.map((c) => {
                                const diff = c.minutes - c.previous_minutes;
                                return (
                                    <div key={c.category} className="flex flex-col gap-0.5 rounded-2xl bg-surface p-3">
                                        <span className="text-xs text-ink-2">{ACTIVITY_CATEGORIES[c.category] ?? c.category}</span>
                                        <span className="text-lg font-extrabold">{short(c.minutes)}</span>
                                        <span className={`text-[11px] font-bold ${diff > 0 ? "text-success-fg" : diff < 0 ? "text-danger-fg" : "text-ink-3"}`}>
                                            지난주보다 {diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : "±0"}분
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {(s.goals?.length || s.days_without_logs != null || s.tasks_done != null) && (
                        <section className="flex flex-col gap-3 rounded-[18px] bg-surface p-4">
                            {s.goals && s.goals.length > 0 && (
                                <>
                                    <h2 className="text-sm font-bold">목표별 시간</h2>
                                    {s.goals.map((g) => {
                                        const ratio = g.weekly_target_minutes ? g.minutes / g.weekly_target_minutes : null;
                                        return (
                                            <div key={g.title} className="flex flex-col gap-1.5">
                                                <div className="flex justify-between gap-2 text-[13px]">
                                                    <span className="min-w-0 truncate">{g.title}</span>
                                                    <span className="shrink-0 font-bold">
                                                        {g.minutes}
                                                        {g.weekly_target_minutes != null && ` / ${g.weekly_target_minutes}`}분
                                                    </span>
                                                </div>
                                                {ratio != null && <ProgressBar value={ratio} tone={ratio >= 1 ? "success" : "brand"} className="h-1.5" />}
                                            </div>
                                        );
                                    })}
                                </>
                            )}
                            {(s.days_without_logs != null || s.tasks_done != null) && (
                                <div className={`flex gap-4 text-[13px] text-body ${s.goals?.length ? "border-t border-divider pt-1" : ""}`}>
                                    {s.days_without_logs != null && (
                                        <span>
                                            기록 없는 날 <b className="text-ink">{s.days_without_logs}일</b>
                                        </span>
                                    )}
                                    {s.tasks_done != null && (
                                        <span>
                                            완료한 문서 작업 <b className="text-ink">{s.tasks_done}건</b>
                                        </span>
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                    <article className="flex flex-col gap-2 rounded-[18px] bg-surface p-4">
                        <h2 className="text-sm font-bold">수피의 한마디</h2>
                        <div className={`${proseClass} text-sm leading-relaxed text-body`}>
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{review.content}</ReactMarkdown>
                        </div>
                    </article>
                </>
            )}
        </Page>
    );
}
