"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ApiError, apiFetch, splitErrors, streamChat } from "@/lib/api";
import { Badge, BackLink, confirmDelete, Icon, proseClass, type Task, TASK_STATUS_LABEL, TASK_STATUS_TONE, useForm } from "@/lib/ui";

type Status = "COMPLETE" | "TRUNCATED" | "REFUSED" | "INTERRUPTED";
type TaskRef = { taskId: string; instruction: string };
type Msg = { role: "user" | "assistant"; content: string; status?: Status; actions?: string[]; tasks?: TaskRef[] };
type Conv = { id: string; title: string | null; channel: "CHAT" | "VOICE"; updatedAt: string };

const STATUS_NOTE: Partial<Record<Status, string>> = {
    TRUNCATED: "답변이 길어 중간에 잘렸어요",
    REFUSED: "답변이 거절됐어요",
    INTERRUPTED: "답변이 중간에 끊겼어요",
};

function Avatar() {
    return (
        // 앱 아이콘 그림을 프로필 사진으로 쓴다
        <Image src="/icon-192.png" alt="" aria-hidden="true" width={192} height={192} className="size-8 shrink-0 rounded-full" />
    );
}

function TaskCard({ taskId, instruction }: TaskRef) {
    const [task, setTask] = useState<Task | null>(null);
    const [gone, setGone] = useState(false);

    useEffect(() => {
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;
        const poll = async () => {
            try {
                const t: Task = await (await apiFetch(`/tasks/${taskId}`)).json();
                if (stopped) return;
                setTask(t);
                if (t.status === "DONE" || t.status === "FAILED") return;
            } catch (e) {
                if (e instanceof ApiError && e.status === 404) return setGone(true);
            }
            if (!stopped) timer = setTimeout(poll, 5000);
        };
        poll();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [taskId]);

    const status = task?.status;
    return (
        <div className="not-prose flex flex-col gap-1.5 rounded-2xl border border-line-soft bg-surface px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-ink-2">
                    <Icon name="file" size={14} />
                    문서 작업
                </span>
                {gone ? (
                    <span className="text-xs text-ink-3">작업이 삭제됐어요</span>
                ) : status ? (
                    <Badge tone={TASK_STATUS_TONE[status]}>{TASK_STATUS_LABEL[status]}</Badge>
                ) : (
                    <span className="text-xs text-ink-3">확인 중…</span>
                )}
            </div>
            <div className="flex items-center gap-2.5">
                <p className="line-clamp-2 flex-1 text-sm leading-normal">{instruction}</p>
                {/* 작업 중에는 펜을 들고 생각하는 수피 */}
                {(status === "PENDING" || status === "RUNNING") && <Image src="/pose-think.png" alt="" width={386} height={338} className="w-16 shrink-0" />}
            </div>
            {(status === "PENDING" || status === "RUNNING") && (
                <div className="h-1 overflow-hidden rounded-full bg-divider" aria-hidden="true">
                    <div className={`h-full rounded-full ${status === "RUNNING" ? "w-1/2 animate-pulse bg-warning-dot" : "w-1/6 bg-neutral-dot"}`} />
                </div>
            )}
            {status === "DONE" &&
                (task?.documentId ? (
                    <Link href="/docs" className="flex items-center gap-1 self-start text-[13px] font-bold text-accent">
                        문서함에서 보기 <Icon name="chevron-right" size={14} strokeWidth={2.4} />
                    </Link>
                ) : (
                    <p className="text-xs text-ink-3">문서 삭제됨</p>
                ))}
            {status === "FAILED" && task?.error && <p className="text-[13px] text-danger-fg">{task.error}</p>}
        </div>
    );
}

export default function ChatPage() {
    const [convs, setConvs] = useState<Conv[]>([]);
    const [convId, setConvId] = useState<string | null>(null);
    const [msgs, setMsgs] = useState<Msg[]>([]);
    const [input, setInput] = useState("");
    const [error, setError] = useState("");
    const form = useForm(["message"]);
    const busy = form.busy;
    const bottom = useRef<HTMLDivElement>(null);

    const loadConvs = () =>
        apiFetch("/conversations")
            .then((r) => r.json())
            .then(setConvs)
            .catch((e) => setError(splitErrors(e, []).form));

    useEffect(() => {
        loadConvs();
        // 휴대폰 알림을 눌러 왔으면 그 알림을 수피의 첫 말풍선으로 보여 준다.
        // 화면에만 보이고 저장하지 않는다: 수피는 읽지 않은 알림을 이미 대화 맥락으로 갖고 있고, 그래서 읽음 처리도 하지 않는다
        const id = new URLSearchParams(location.search).get("notification");
        if (!id) return;
        apiFetch("/notifications?unread=false")
            .then((r) => r.json())
            .then((list: { id: string; body: string }[]) => {
                const n = list.find((x) => x.id === id);
                if (n) setMsgs((p) => (p.length ? p : [{ role: "assistant", content: n.body }]));
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        bottom.current?.scrollIntoView({ behavior: "smooth" });
    }, [msgs]);

    const newConv = () => {
        setConvId(null);
        setMsgs([]);
        setError("");
        form.reset();
    };

    const openConv = async (id: string) => {
        if (!id) return newConv();
        setConvId(id);
        setError("");
        form.reset();
        try {
            const res = await apiFetch(`/conversations/${id}/messages`);
            setMsgs(await res.json());
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const deleteConv = async () => {
        if (!convId) return;
        try {
            if (!(await confirmDelete(`/conversations/${convId}`, "이 대화를 삭제할까요? 되돌릴 수 없습니다."))) return;
            newConv();
            loadConvs();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const patchLast = (f: (m: Msg) => Msg) => setMsgs((p) => [...p.slice(0, -1), f(p[p.length - 1])]);

    const send = async () => {
        const text = input.trim();
        if (!text || busy) return;
        setError("");
        setMsgs((p) => [...p, { role: "user", content: text }, { role: "assistant", content: "" }]);

        let received = "";
        const ok = await form.submit(async () => {
            let finished = false;
            let failure: { code: string; message: string } | null = null;
            await streamChat({ conversationId: convId, message: text }, (event, data) => {
                if (event === "meta") setConvId(data.conversationId);
                else if (event === "delta") {
                    received += data.text;
                    patchLast((m) => ({ ...m, content: m.content + data.text }));
                } else if (event === "action") patchLast((m) => ({ ...m, actions: [...(m.actions ?? []), data.summary] }));
                else if (event === "task") patchLast((m) => ({ ...m, tasks: [...(m.tasks ?? []), data] }));
                else if (event === "done") {
                    finished = true;
                    patchLast((m) => ({ ...m, status: data.status }));
                } else if (event === "error") failure = data;
            });
            if (failure) {
                const { code, message } = failure;
                // 대화가 지워져 답변이 저장되지 않았다. 다음 메시지는 새 대화로 보낸다
                if (code === "CONVERSATION_DELETED") setConvId(null);
                throw new Error(message);
            }
            if (!finished) throw new Error("연결이 끊겨 답변을 끝까지 받지 못했어요.");
        });

        if (ok) setInput("");
        // 실패하면 입력은 그대로 둔다. 답이 비었으면 서버도 질문을 저장하지 않으므로 화면에서도 뺀다
        else if (!received) setMsgs((p) => p.slice(0, -2));
        else patchLast((m) => ({ ...m, status: m.status ?? "INTERRUPTED" }));
        loadConvs();
    };

    const current = convs.find((c) => c.id === convId);
    const title = convId ? (current?.title ?? "(제목 없음)") : "새 대화";

    return (
        <main className="mx-auto flex h-dvh w-full max-w-2xl flex-col">
            <header className="flex items-center gap-2 border-b border-line-soft bg-surface p-3">
                <BackLink />
                {/* 대화 고르기: 제목처럼 보이는 select */}
                <label className="relative flex h-11 min-w-0 flex-1 items-center gap-1 text-base font-bold">
                    <span className="truncate">{title}</span>
                    <Icon name="chevron-down" size={16} className="text-ink-2" />
                    <select
                        value={convId ?? ""}
                        onChange={(e) => openConv(e.target.value)}
                        disabled={busy}
                        aria-label="대화 선택"
                        className="absolute inset-0 cursor-pointer opacity-0"
                    >
                        <option value="">새 대화</option>
                        {convs.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.channel === "VOICE" ? "[통화] " : ""}
                                {c.title ?? "(제목 없음)"}
                            </option>
                        ))}
                    </select>
                </label>
                <button onClick={newConv} disabled={busy} aria-label="새 대화" className="btn-soft flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-accent disabled:opacity-40">
                    <Icon name="plus" />
                </button>
                {convId && (
                    <button onClick={deleteConv} disabled={busy} aria-label="대화 삭제" className="flex size-11 shrink-0 items-center justify-center rounded-full text-danger-fg disabled:opacity-40">
                        <Icon name="close" size={18} />
                    </button>
                )}
            </header>

            <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4">
                {msgs.length === 0 && (
                    <div className="m-auto flex flex-col items-center gap-2 text-center text-sm text-ink-2">
                        <Avatar />
                        수피에게 무엇이든 물어보세요
                    </div>
                )}
                {msgs.map((m, i) =>
                    m.role === "user" ? (
                        <div key={i} className="max-w-[78%] self-end rounded-[18px_18px_4px_18px] bg-brand px-3.5 py-2.5 text-[15px] leading-normal whitespace-pre-wrap text-on-brand">
                            {m.content}
                        </div>
                    ) : (
                        <div key={i} className="flex items-start gap-2">
                            <Avatar />
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                {m.actions?.map((a, j) => (
                                    <span key={j} className="flex min-h-7 items-center gap-1.5 self-start rounded-2xl bg-brand-subtle px-2.5 py-1 text-xs font-medium text-on-subtle">
                                        <Icon name="check" size={14} />
                                        {a}
                                    </span>
                                ))}
                                <div className={`${proseClass} rounded-[4px_18px_18px_18px] bg-surface px-3.5 py-3 text-[15px] leading-relaxed`}>
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content || "…"}</ReactMarkdown>
                                </div>
                                {m.tasks?.map((t) => <TaskCard key={t.taskId} {...t} />)}
                                {m.status && STATUS_NOTE[m.status] && <p className="text-xs text-warning-fg">{STATUS_NOTE[m.status]}</p>}
                            </div>
                        </div>
                    ),
                )}
                <p role="alert" className="text-sm text-danger-fg empty:hidden">
                    {error || form.error}
                </p>
                <div ref={bottom} />
            </div>

            <div className="border-t border-line-soft bg-surface px-3 pt-2.5 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
                <div className="flex items-end gap-2">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                send();
                            }
                        }}
                        readOnly={busy}
                        rows={1}
                        maxLength={20000}
                        aria-label="메시지"
                        aria-invalid={!!form.fields.message}
                        placeholder="수피에게 메시지 보내기"
                        className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-line bg-page px-4 py-[11px] text-[15px] outline-none [field-sizing:content] read-only:opacity-60 focus:border-accent"
                    />
                    <button onClick={send} disabled={busy} aria-label="보내기" className="btn-3d flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand disabled:opacity-40">
                        <Icon name="arrow-up" />
                    </button>
                </div>
                {form.fields.message && <p className="mt-1 text-sm text-danger-fg">{form.fields.message}</p>}
            </div>
        </main>
    );
}
