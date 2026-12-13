"use client";

import { useState } from "react";
import { splitErrors } from "@/lib/api";
import {
    ACTIVITY_CATEGORIES,
    type ActivityCategory,
    CATEGORY_BAR,
    confirmDelete,
    EmptyText,
    ErrorText,
    FootNote,
    formatMinutes,
    Icon,
    inputClass,
    Page,
    SectionLabel,
    useList,
} from "@/lib/ui";

type Activity = { id: string; category: ActivityCategory; description: string; minutes: number | null; date: string };

/** "2025-12-13" → "12월 13일 오늘" / "12월 12일 토요일" */
function dayTitle(date: string) {
    const d = new Date(`${date}T00:00:00`);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" }) + " " + (isToday ? "오늘" : d.toLocaleDateString("ko-KR", { weekday: "long" }));
}

export default function ActivitiesPage() {
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [picking, setPicking] = useState(false);
    const invalid = !!from && !!to && from > to;
    const query = new URLSearchParams(Object.entries({ from, to }).filter(([, v]) => v)).toString();
    const list = useList<Activity>(invalid ? null : `/activities${query ? `?${query}` : ""}`);
    const [error, setError] = useState("");

    const remove = async (a: Activity) => {
        setError("");
        try {
            if (await confirmDelete(`/activities/${a.id}`, `이 활동 기록을 삭제할까요?\n\n${a.description}`)) list.reload();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const items = list.items ?? [];
    const total = items.reduce((sum, a) => sum + (a.minutes ?? 0), 0);
    const byCategory = (Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[])
        .map((c) => [c, items.filter((a) => a.category === c).reduce((sum, a) => sum + (a.minutes ?? 0), 0)] as const)
        .filter(([, m]) => m > 0);
    const days = [...new Set(items.map((a) => a.date))];
    const rangeLabel = from || to ? `${from ? from.slice(5).replace("-", ".") : "…"} ~ ${to ? to.slice(5).replace("-", ".") : "…"}` : "최근 7일";

    return (
        <Page
            title="활동 기록"
            action={
                <button
                    onClick={() => setPicking((p) => !p)}
                    aria-expanded={picking}
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-body"
                >
                    <Icon name="calendar" size={14} />
                    {rangeLabel}
                </button>
            }
        >
            {picking && (
                <div className="flex flex-col gap-3 rounded-[18px] bg-surface p-4">
                    <div className="grid grid-cols-2 gap-3 text-[13px] font-medium text-body">
                        <label className="flex flex-col gap-1.5">
                            시작
                            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
                        </label>
                        <label className="flex flex-col gap-1.5">
                            끝
                            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} />
                        </label>
                    </div>
                    {(from || to) && (
                        <button
                            onClick={() => {
                                setFrom("");
                                setTo("");
                            }}
                            className="self-start text-[13px] font-bold text-accent"
                        >
                            최근 7일로 돌아가기
                        </button>
                    )}
                </div>
            )}
            <ErrorText>{invalid ? "시작일이 끝일보다 늦습니다." : error || list.error}</ErrorText>

            {items.length > 0 && (
                <section aria-label="합계" className="flex flex-col gap-3 rounded-[20px] bg-surface p-4">
                    <div className="flex items-baseline gap-2">
                        <p className="text-[28px] font-extrabold tracking-tight">{formatMinutes(total)}</p>
                        <span className="text-[13px] text-ink-2">{items.length}건</span>
                    </div>
                    {total > 0 && (
                        <>
                            {/* 분류 이름은 막대 위에, 시간은 바로 아래 같은 칸에. 짧은 칸도 이름이 보이게 최소 너비를 둔다 */}
                            <div>
                                <div className="flex h-[30px] gap-0.5 overflow-hidden rounded-lg text-xs font-bold">
                                    {byCategory.map(([c, m]) => (
                                        <span key={c} className={`block min-w-14 truncate px-2 leading-[30px] ${CATEGORY_BAR[c]}`} style={{ flex: m }}>
                                            {ACTIVITY_CATEGORIES[c]}
                                        </span>
                                    ))}
                                </div>
                                <div className="mt-1 flex gap-0.5 text-xs text-ink-2">
                                    {byCategory.map(([c, m]) => (
                                        <span key={c} className="block min-w-14 truncate px-2" style={{ flex: m }}>
                                            {formatMinutes(m)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </section>
            )}

            {list.items?.length === 0 && <EmptyText>기록이 없어요.</EmptyText>}
            {days.map((day) => (
                <section key={day} className="flex flex-col gap-3.5">
                    <SectionLabel>{dayTitle(day)}</SectionLabel>
                    <ul className="overflow-hidden rounded-[18px] bg-surface">
                        {items
                            .filter((a) => a.date === day)
                            .map((a) => (
                                <li key={a.id} className="flex items-center gap-3 border-b border-divider py-3 pr-2 pl-4 last:border-b-0">
                                    <span className={`h-8 w-2 shrink-0 rounded-full ${CATEGORY_BAR[a.category]}`} />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[15px]">{a.description}</p>
                                        <p className="mt-0.5 text-xs text-ink-2">
                                            {ACTIVITY_CATEGORIES[a.category]}
                                            {a.minutes != null && ` · ${a.minutes}분`}
                                        </p>
                                    </div>
                                    <button onClick={() => remove(a)} aria-label="활동 삭제" className="flex size-11 shrink-0 items-center justify-center text-ink-3">
                                        <Icon name="close" size={16} />
                                    </button>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}
            <FootNote>활동은 통화나 채팅에서 말하면 기록돼요</FootNote>
        </Page>
    );
}
