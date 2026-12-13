"use client";

import { type FormEvent, useState } from "react";
import { splitErrors } from "@/lib/api";
import {
    ChipGroup,
    ChoiceChips,
    cardClass,
    confirmDelete,
    dangerButton,
    EmptyText,
    ErrorText,
    Fab,
    Field,
    formatWhen,
    inputClass,
    Page,
    sendJson,
    Sheet,
    SheetActions,
    useForm,
    useList,
} from "@/lib/ui";

const CATEGORIES = { FACT: "사실", PREFERENCE: "선호", ROUTINE: "루틴", GOAL: "목표", PROGRESS: "진행 상황", OTHER: "기타" } as const;
type Category = keyof typeof CATEGORIES;
type Memory = { id: string; category: Category; content: string; createdAt: string; updatedAt: string };

const empty = { category: "FACT" as Category, content: "" };
const FILTERS = [["", "전체"], ...Object.entries(CATEGORIES)] as [Category | "", string][];

export default function MemoriesPage() {
    const [filter, setFilter] = useState<Category | "">("");
    const memories = useList<Memory>(filter ? `/memories?category=${filter}` : "/memories");
    const form = useForm(["category", "content"]);
    const [sheet, setSheet] = useState(false);
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState(empty);
    const [error, setError] = useState("");

    const close = () => {
        setSheet(false);
        setEditing(null);
        setDraft(empty);
        form.reset();
    };

    const openNew = () => {
        close();
        setSheet(true);
    };

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const ok = await form.submit(() => (editing ? sendJson(`/memories/${editing}`, "PUT", draft) : sendJson("/memories", "POST", draft)));
        if (ok) {
            close();
            memories.reload();
        }
    };

    const remove = async () => {
        if (!editing) return;
        setError("");
        try {
            if (!(await confirmDelete(`/memories/${editing}`, `이 기억을 삭제할까요?\n\n${draft.content}`))) return;
            close();
            memories.reload();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    return (
        <Page title="기억 관리" intro="수피가 대화에서 기억한 내용이에요. 모든 대화와 통화에 함께 쓰여요.">
            <ChipGroup label="분류" options={FILTERS} value={filter} onChange={setFilter} />
            <ErrorText>{sheet ? "" : error || memories.error}</ErrorText>
            {memories.items?.length === 0 && <EmptyText>기억이 없어요.</EmptyText>}
            <ul className="flex flex-col gap-2.5">
                {memories.items?.map((m) => (
                    <li key={m.id}>
                        {/* 누르면 수정 시트가 열린다 */}
                        <button
                            onClick={() => {
                                setEditing(m.id);
                                setDraft({ category: m.category, content: m.content });
                                setError("");
                                form.reset();
                                setSheet(true);
                            }}
                            className={`${cardClass} flex w-full flex-col gap-1.5 px-4 py-3.5 text-left`}
                        >
                            <span className="flex w-full justify-between text-xs text-ink-2">
                                <span className="font-bold text-on-subtle">{CATEGORIES[m.category]}</span>
                                <span>{formatWhen(m.updatedAt, false)}</span>
                            </span>
                            <span className="text-[15px] leading-normal whitespace-pre-wrap">{m.content}</span>
                        </button>
                    </li>
                ))}
            </ul>

            <Fab onClick={openNew}>기억 추가</Fab>

            <Sheet open={sheet} onClose={close} title={editing ? "기억 수정" : "기억 추가"}>
                <form onSubmit={save} className="flex flex-col gap-4">
                    <ChoiceChips
                        legend="분류"
                        options={Object.entries(CATEGORIES) as [Category, string][]}
                        value={draft.category}
                        onChange={(category) => setDraft({ ...draft, category })}
                        error={form.fields.category}
                    />
                    <Field label="내용" error={form.fields.content}>
                        <textarea
                            required
                            maxLength={500}
                            rows={3}
                            value={draft.content}
                            onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                            placeholder="예: 커피는 디카페인만 마신다"
                            className={`${inputClass} resize-none`}
                        />
                        <span className="self-end text-xs font-normal text-ink-3">{draft.content.length} / 500</span>
                    </Field>
                    <ErrorText>{form.error || error}</ErrorText>
                    <SheetActions
                        onCancel={close}
                        busy={form.busy}
                        submitLabel={editing ? "저장" : "추가"}
                        extra={
                            editing && (
                                <button type="button" onClick={remove} className={`${dangerButton} self-center`}>
                                    기억 삭제
                                </button>
                            )
                        }
                    />
                </form>
            </Sheet>
        </Page>
    );
}
