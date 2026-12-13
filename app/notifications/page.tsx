"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { apiFetch, splitErrors } from "@/lib/api";
import { ChipGroup, EmptyText, ErrorText, FootNote, formatWhen, Icon, Page, proseClass, useList } from "@/lib/ui";

type Notification = { id: string; title: string; body: string; createdAt: string; readAt: string | null };

export default function NotificationsPage() {
    const [filter, setFilter] = useState<"all" | "unread">("all");
    // 칩에 읽지 않은 개수를 보여 주려고 전부 받아서 화면에서 나눈다
    const list = useList<Notification>("/notifications?unread=false");
    const [error, setError] = useState("");

    const markRead = async (n: Notification) => {
        if (n.readAt) return;
        setError("");
        try {
            await apiFetch(`/notifications/${n.id}/read`, { method: "POST" });
            list.reload();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const unread = list.items?.filter((n) => !n.readAt) ?? [];
    const shown = filter === "unread" ? unread : list.items;

    return (
        <Page title="알림함">
            <ChipGroup
                label="보기"
                options={[
                    ["all", "전체"],
                    ["unread", list.items ? `읽지 않음 ${unread.length}` : "읽지 않음"],
                ]}
                value={filter}
                onChange={setFilter}
            />
            <ErrorText>{error || list.error}</ErrorText>
            {shown?.length === 0 && <EmptyText>{filter === "unread" ? "읽지 않은 알림이 없어요." : "알림이 없어요."}</EmptyText>}
            <ul className="flex flex-col gap-2.5">
                {shown?.map((n) => (
                    // 알림을 누르면 읽음으로 바뀐다. 키보드로는 제목 버튼으로 같은 일을 한다
                    <li key={n.id} onClick={() => markRead(n)} className={`flex gap-3 rounded-[18px] bg-surface px-4 py-3.5 ${n.readAt ? "" : "cursor-pointer"}`}>
                        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${n.readAt ? "bg-muted-bg text-ink-3" : "bg-brand-subtle text-accent"}`}>
                            <Icon name="bell" size={18} />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <div className="flex items-center justify-between gap-2">
                                {n.readAt ? (
                                    <p className="min-w-0 text-[15px] font-bold text-ink-2">{n.title}</p>
                                ) : (
                                    <button onClick={(e) => { e.stopPropagation(); markRead(n); }} className="min-w-0 text-left text-[15px] font-bold" aria-label={`${n.title}, 읽음으로 표시`}>
                                        {n.title}
                                    </button>
                                )}
                                <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-3">
                                    {!n.readAt && <span className="size-2 rounded-full bg-accent" aria-label="읽지 않음" />}
                                    {formatWhen(n.createdAt)}
                                </span>
                            </div>
                            <div className={`${proseClass} text-sm leading-relaxed ${n.readAt ? "text-ink-2" : "text-body"}`}>
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{n.body}</ReactMarkdown>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
            {unread.length > 0 && <FootNote>알림을 누르면 읽음으로 바뀌어요</FootNote>}
        </Page>
    );
}
