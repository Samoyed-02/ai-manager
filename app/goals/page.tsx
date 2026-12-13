"use client";

import { type FormEvent, useState } from "react";
import {
    ACTIVITY_CATEGORIES,
    type ActivityCategory,
    Badge,
    CATEGORY_TONE,
    ChipGroup,
    ChoiceChips,
    cardClass,
    EmptyText,
    ErrorText,
    Fab,
    Field,
    formatMinutes,
    inputClass,
    neutralButton,
    Page,
    ProgressBar,
    sendJson,
    Sheet,
    SheetActions,
    subtleButton,
    useForm,
    useList,
    dday,
} from "@/lib/ui";

const STATUSES = { ACTIVE: "진행 중", DONE: "달성", DROPPED: "중단" } as const;
type Status = keyof typeof STATUSES;
type Goal = {
    id: string;
    title: string;
    description: string | null;
    category: ActivityCategory;
    status: Status;
    weeklyTargetMinutes: number | null;
    dueDate: string | null;
    thisWeekMinutes: number;
    daysLeft: number | null;
};
type Draft = { title: string; category: ActivityCategory; description: string; weeklyTargetMinutes: string; dueDate: string; status: Status };
const empty: Draft = { title: "", category: "STUDY", description: "", weeklyTargetMinutes: "", dueDate: "", status: "ACTIVE" };

export default function GoalsPage() {
    const [filter, setFilter] = useState<Status>("ACTIVE");
    // 칩마다 개수를 보여 주려고 전부 받아서 화면에서 나눈다
    const goals = useList<Goal>("/goals");
    const form = useForm(["title", "category", "description", "weeklyTargetMinutes", "dueDate", "status"]);
    const [sheet, setSheet] = useState(false);
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft>(empty);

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

    const openEdit = (g: Goal) => {
        setEditing(g.id);
        setDraft({
            title: g.title,
            category: g.category,
            description: g.description ?? "",
            weeklyTargetMinutes: g.weeklyTargetMinutes?.toString() ?? "",
            dueDate: g.dueDate ?? "",
            status: g.status,
        });
        form.reset();
        setSheet(true);
    };

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const body = {
            ...draft,
            weeklyTargetMinutes: draft.weeklyTargetMinutes ? Number(draft.weeklyTargetMinutes) : null,
            dueDate: draft.dueDate || null,
            status: editing ? draft.status : undefined,
        };
        const ok = await form.submit(() => (editing ? sendJson(`/goals/${editing}`, "PUT", body) : sendJson("/goals", "POST", body)));
        if (ok) {
            close();
            goals.reload();
        }
    };

    const setStatus = (g: Goal, status: Status) => form.submit(() => sendJson(`/goals/${g.id}`, "PUT", { status })).then(() => goals.reload());

    // 서버는 null을 "바꾸지 않음"으로 받아 수정 때 비워도 기존 값이 남는다
    const keepHint = editing ? "비우면 기존 값 유지" : "선택";
    const count = (s: Status) => goals.items?.filter((g) => g.status === s).length ?? 0;
    const shown = goals.items?.filter((g) => g.status === filter);

    return (
        <Page title="목표">
            <ChipGroup
                label="상태"
                options={(Object.keys(STATUSES) as Status[]).map((s) => [s, goals.items ? `${STATUSES[s]} ${count(s)}` : STATUSES[s]] as const)}
                value={filter}
                onChange={setFilter}
            />
            <ErrorText>{goals.error || (sheet ? "" : form.error)}</ErrorText>
            {shown?.length === 0 && <EmptyText>{STATUSES[filter]}인 목표가 없어요.</EmptyText>}
            <ul className="flex flex-col gap-2.5">
                {shown?.map((g) => {
                    const target = g.weeklyTargetMinutes;
                    const ratio = target ? g.thisWeekMinutes / target : 0;
                    return (
                        <li key={g.id} className={`${cardClass} flex flex-col gap-2.5`}>
                            <div className="flex items-center justify-between gap-2">
                                <Badge tone={CATEGORY_TONE[g.category]}>{ACTIVITY_CATEGORIES[g.category]}</Badge>
                                {g.daysLeft != null && g.status === "ACTIVE" && <span className="text-xs font-bold text-warning-fg">{dday(g.daysLeft)}</span>}
                            </div>
                            <p className="text-base font-bold">{g.title}</p>
                            {g.description && <p className="line-clamp-3 text-sm leading-normal text-body">{g.description}</p>}
                            {target && (
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex justify-between text-[13px]">
                                        <span className="text-ink-2">이번 주</span>
                                        <span className="font-bold">
                                            {formatMinutes(g.thisWeekMinutes)} / {formatMinutes(target)}
                                        </span>
                                    </div>
                                    <ProgressBar value={ratio} tone={ratio >= 1 ? "success" : "brand"} />
                                </div>
                            )}
                            <div className="flex flex-wrap gap-2">
                                {g.status === "ACTIVE" ? (
                                    <>
                                        <button onClick={() => window.confirm(`"${g.title}" 목표를 달성으로 바꿀까요?`) && setStatus(g, "DONE")} className={subtleButton}>
                                            달성
                                        </button>
                                        <button onClick={() => window.confirm(`"${g.title}" 목표를 중단할까요?`) && setStatus(g, "DROPPED")} className={neutralButton}>
                                            중단
                                        </button>
                                    </>
                                ) : (
                                    <button onClick={() => setStatus(g, "ACTIVE")} className={subtleButton}>
                                        다시 진행
                                    </button>
                                )}
                                <button onClick={() => openEdit(g)} className={neutralButton}>
                                    수정
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>

            <Fab onClick={openNew}>목표 추가</Fab>

            <Sheet open={sheet} onClose={close} title={editing ? "목표 수정" : "목표 추가"}>
                <form onSubmit={save} className="flex flex-col gap-4">
                    <Field label="목표" error={form.fields.title}>
                        <input required maxLength={100} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="예: Spring 백엔드 공부" className={inputClass} />
                    </Field>
                    <ChoiceChips
                        legend="분류"
                        options={Object.entries(ACTIVITY_CATEGORIES) as [ActivityCategory, string][]}
                        value={draft.category}
                        onChange={(category) => setDraft({ ...draft, category })}
                        error={form.fields.category}
                    />
                    <Field label="설명" hint="선택" error={form.fields.description}>
                        <textarea maxLength={1000} rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={`${inputClass} resize-none`} />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="주간 목표(분)" hint={keepHint} error={form.fields.weeklyTargetMinutes}>
                            <input type="number" min={1} max={10080} value={draft.weeklyTargetMinutes} onChange={(e) => setDraft({ ...draft, weeklyTargetMinutes: e.target.value })} className={inputClass} />
                        </Field>
                        <Field label="마감일" hint={keepHint} error={form.fields.dueDate}>
                            <input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={inputClass} />
                        </Field>
                    </div>
                    {editing && (
                        <ChoiceChips
                            legend="상태"
                            options={Object.entries(STATUSES) as [Status, string][]}
                            value={draft.status}
                            onChange={(status) => setDraft({ ...draft, status })}
                            error={form.fields.status}
                        />
                    )}
                    <ErrorText>{form.error}</ErrorText>
                    <SheetActions onCancel={close} busy={form.busy} submitLabel={editing ? "저장" : "추가"} />
                </form>
            </Sheet>
        </Page>
    );
}
