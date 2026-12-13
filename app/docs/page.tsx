"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { apiFetch, splitErrors } from "@/lib/api";
import {
    Badge,
    confirmDelete,
    dangerButton,
    EmptyText,
    ErrorText,
    formatWhen,
    Icon,
    Page,
    proseClass,
    subtleButton,
    type Task,
    TASK_STATUS_LABEL,
    TASK_STATUS_TONE,
    useList,
} from "@/lib/ui";

const cardClass = "flex flex-col gap-2 rounded-[18px] bg-surface px-4 py-3.5";

type DocSummary = { id: string; taskId: string | null; title: string; createdAt: string };
type Doc = DocSummary & { content: string };

export default function DocsPage() {
    const tasks = useList<Task>("/tasks");
    const docs = useList<DocSummary>("/documents");
    const [doc, setDoc] = useState<Doc | null>(null);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);
    const [tab, setTab] = useState<"tasks" | "others">("tasks");
    const { reload } = tasks;

    useEffect(() => {
        const timer = setInterval(reload, 5000);
        return () => clearInterval(timer);
    }, [reload]);

    const run = async (action: () => Promise<unknown>) => {
        setError("");
        try {
            await action();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const openDoc = (id: string) =>
        run(async () => {
            setDoc(await (await apiFetch(`/documents/${id}`)).json());
            setCopied(false);
        });

    const deleteDoc = (id: string) =>
        run(async () => {
            if (!(await confirmDelete(`/documents/${id}`, "이 문서를 삭제할까요? 작업 기록은 남습니다."))) return;
            setDoc(null);
            tasks.reload();
            docs.reload();
        });

    const deleteTask = (id: string) =>
        run(async () => {
            if (!(await confirmDelete(`/tasks/${id}`, "이 작업을 삭제할까요? 만들어진 문서는 남습니다."))) return;
            tasks.reload();
            docs.reload();
        });

    const copy = async () => {
        if (!doc) return;
        await navigator.clipboard.writeText(doc.content);
        setCopied(true);
    };

    if (doc) {
        return (
            <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-3 pb-10">
                <header className="flex items-center gap-2">
                    <button onClick={() => setDoc(null)} aria-label="목록으로" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
                        <Icon name="chevron-left" />
                    </button>
                    <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold">{doc.title}</h1>
                </header>
                <div className="flex gap-2">
                    <button onClick={copy} className={subtleButton}>
                        {copied ? (
                            <>
                                <Icon name="check" size={14} /> 복사됨
                            </>
                        ) : (
                            "마크다운 복사"
                        )}
                    </button>
                    <button onClick={() => deleteDoc(doc.id)} className={dangerButton}>
                        삭제
                    </button>
                </div>
                <ErrorText>{error}</ErrorText>
                <article className={`${proseClass} rounded-[18px] bg-surface p-5`}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{doc.content}</ReactMarkdown>
                </article>
            </main>
        );
    }

    // 작업이 지워졌거나 최근 20개 밖이라 작업 목록에서 열 수 없는 문서
    const otherDocs = (docs.items ?? []).filter((d) => !tasks.items?.some((t) => t.documentId === d.id));
    const tabClass = (on: boolean) => `h-10 rounded-[10px] text-sm ${on ? "bg-surface font-bold text-ink shadow-[0_1px_3px_rgba(31,27,46,0.08)]" : "font-medium text-ink-2"}`;

    return (
        <Page title="문서함">
            <div role="tablist" aria-label="문서함 보기" className="grid grid-cols-2 rounded-[14px] bg-muted-bg p-1">
                <button role="tab" aria-selected={tab === "tasks"} onClick={() => setTab("tasks")} className={tabClass(tab === "tasks")}>
                    맡긴 작업{tasks.items ? ` ${tasks.items.length}` : ""}
                </button>
                <button role="tab" aria-selected={tab === "others"} onClick={() => setTab("others")} className={tabClass(tab === "others")}>
                    그 밖의 문서{docs.items ? ` ${otherDocs.length}` : ""}
                </button>
            </div>
            <ErrorText>{error || tasks.error || docs.error}</ErrorText>

            {tab === "tasks" && (
                <>
                    {tasks.items?.length === 0 && <EmptyText>맡긴 작업이 없어요. 채팅이나 통화에서 문서 작성을 맡겨 보세요.</EmptyText>}
                    <ul className="flex flex-col gap-2.5">
                        {tasks.items?.map((t) => (
                            <li key={t.id} className={cardClass}>
                                <div className="flex items-center justify-between gap-2">
                                    <Badge tone={TASK_STATUS_TONE[t.status]} dot>
                                        {TASK_STATUS_LABEL[t.status]}
                                    </Badge>
                                    <span className="flex items-center text-xs text-ink-3">
                                        {formatWhen(t.createdAt)}
                                        <button onClick={() => deleteTask(t.id)} aria-label="작업 삭제" className="-mr-2 flex size-9 items-center justify-center">
                                            <Icon name="close" size={14} />
                                        </button>
                                    </span>
                                </div>
                                <p className="line-clamp-2 text-[15px] leading-normal">{t.instruction}</p>
                                {t.status === "DONE" &&
                                    (t.documentId ? (
                                        <button onClick={() => t.documentId && openDoc(t.documentId)} className="flex items-center gap-1 self-start text-[13px] font-bold text-accent">
                                            문서 열기 <Icon name="chevron-right" size={14} strokeWidth={2.4} />
                                        </button>
                                    ) : (
                                        <p className="text-xs text-ink-3">문서 삭제됨</p>
                                    ))}
                                {t.status === "FAILED" && t.error && <p className="line-clamp-2 rounded-[10px] bg-danger-bg px-2.5 py-2 text-[13px] text-danger-fg">{t.error}</p>}
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {tab === "others" && (
                <>
                    {docs.items && otherDocs.length === 0 && <EmptyText>그 밖의 문서가 없어요.</EmptyText>}
                    <ul className="flex flex-col gap-2.5">
                        {otherDocs.map((d) => (
                            <li key={d.id}>
                                <button onClick={() => openDoc(d.id)} className={`${cardClass} w-full text-left`}>
                                    <span className="text-xs text-ink-3">{formatWhen(d.createdAt)}</span>
                                    <span className="line-clamp-2 text-[15px] leading-normal">{d.title}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Page>
    );
}
