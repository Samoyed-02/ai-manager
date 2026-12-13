"use client";

import { type FormEvent, useState } from "react";
import { splitErrors } from "@/lib/api";
import {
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
    Switch,
    useForm,
    useList,
} from "@/lib/ui";

const KINDS = {
    REMINDER: { label: "알림", hint: "보낼 문구" },
    BRIEFING: { label: "브리핑", hint: "브리핑에 담을 내용 지시" },
    REVIEW: { label: "회고", hint: "회고에 담을 내용 지시" },
} as const;
type Kind = keyof typeof KINDS;
const DAYS = [
    ["MON", "월"],
    ["TUE", "화"],
    ["WED", "수"],
    ["THU", "목"],
    ["FRI", "금"],
    ["SAT", "토"],
    ["SUN", "일"],
] as const;

type Routine = {
    id: string;
    title: string;
    kind: Kind;
    message: string;
    days: string[];
    time: string;
    schedule: string;
    enabled: boolean;
    nextRunAt: string;
    lastRunAt: string | null;
};
type Draft = { title: string; kind: Kind; message: string; time: string; days: string[]; enabled: boolean };
const empty: Draft = { title: "", kind: "REMINDER", message: "", time: "08:00", days: [], enabled: true };

export default function RoutinesPage() {
    const routines = useList<Routine>("/routines");
    const form = useForm(["title", "kind", "message", "time", "days", "enabled"]);
    const [sheet, setSheet] = useState(false);
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft>(empty);
    const [error, setError] = useState("");
    const [toggling, setToggling] = useState<string | null>(null);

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

    const openEdit = (r: Routine) => {
        setEditing(r.id);
        setDraft({ title: r.title, kind: r.kind, message: r.message, time: r.time, days: r.days, enabled: r.enabled });
        form.reset();
        setSheet(true);
    };

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const ok = await form.submit(() => (editing ? sendJson(`/routines/${editing}`, "PUT", draft) : sendJson("/routines", "POST", draft)));
        if (ok) {
            close();
            routines.reload();
        }
    };

    const run = async (action: () => Promise<unknown>) => {
        setError("");
        try {
            await action();
            routines.reload();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const toggle = async (r: Routine) => {
        setToggling(r.id);
        await run(() => sendJson(`/routines/${r.id}`, "PUT", { enabled: !r.enabled }));
        setToggling(null);
    };

    const remove = async () => {
        if (!editing) return;
        const title = draft.title;
        await run(async () => {
            if (await confirmDelete(`/routines/${editing}`, `"${title}" 루틴을 삭제할까요?`)) close();
        });
    };

    const toggleDay = (code: string) => setDraft({ ...draft, days: draft.days.includes(code) ? draft.days.filter((d) => d !== code) : [...draft.days, code] });

    return (
        <Page title="루틴" intro="정해진 시각에 수피가 알림을 보내거나 회고를 써요 · 한국 시간">
            <ErrorText>{error || routines.error}</ErrorText>
            {routines.items?.length === 0 && <EmptyText>루틴이 없어요. 아래 버튼으로 만들어 보세요.</EmptyText>}
            <ul className="flex flex-col gap-2.5">
                {routines.items?.map((r) => (
                    <li key={r.id} className={`${cardClass} flex flex-col gap-2.5`}>
                        <div className="flex items-start justify-between gap-3">
                            {/* 카드를 누르면 수정 시트가 열린다 */}
                            <button onClick={() => openEdit(r)} className="min-w-0 text-left">
                                <p className={`text-[28px] leading-[1.1] font-extrabold tracking-tight ${r.enabled ? "" : "text-neutral-dot"}`}>{r.time}</p>
                                <p className={`mt-1.5 truncate text-[15px] font-bold ${r.enabled ? "" : "text-ink-3"}`}>{r.title}</p>
                            </button>
                            <Switch checked={r.enabled} onChange={() => toggle(r)} disabled={toggling === r.id} label={`${r.title} ${r.enabled ? "켜짐" : "꺼짐"}`} />
                        </div>
                        {r.days.length > 0 && r.days.length < 7 && (
                            <div className={`flex gap-1 ${r.enabled ? "" : "opacity-45"}`} aria-label={`요일: ${r.schedule}`}>
                                {DAYS.map(([code, label]) => {
                                    const on = r.days.includes(code);
                                    return (
                                        <span key={code} aria-hidden="true" className={`flex h-7 w-8 items-center justify-center rounded-lg text-xs ${on ? "bg-brand-subtle font-bold text-on-subtle" : "bg-page text-neutral-dot"}`}>
                                            {label}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                        <p className={`text-xs ${r.enabled ? "text-ink-2" : "text-ink-3"}`}>
                            {KINDS[r.kind].label} · {r.schedule} · {r.enabled ? `다음 ${formatWhen(r.nextRunAt)}` : "꺼짐"}
                        </p>
                    </li>
                ))}
            </ul>

            <Fab onClick={openNew}>루틴 추가</Fab>

            <Sheet open={sheet} onClose={close} title={editing ? "루틴 수정" : "루틴 추가"}>
                <form onSubmit={save} className="flex flex-col gap-4">
                    <Field label="이름" error={form.fields.title}>
                        <input required maxLength={100} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="예: 아침 브리핑" className={inputClass} />
                    </Field>
                    <ChoiceChips
                        legend="종류"
                        options={Object.entries(KINDS).map(([k, v]) => [k as Kind, v.label] as const)}
                        value={draft.kind}
                        onChange={(kind) => setDraft({ ...draft, kind })}
                        error={form.fields.kind}
                    />
                    <Field label={KINDS[draft.kind].hint} error={form.fields.message}>
                        <textarea required maxLength={2000} rows={2} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} className={`${inputClass} resize-none`} />
                    </Field>
                    <Field label="시각" hint="한국 시간" error={form.fields.time}>
                        <input type="time" required value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className={inputClass} />
                    </Field>
                    <fieldset>
                        <legend className="mb-2 text-[13px] font-medium text-body">
                            요일 <span className="ml-1 font-normal text-ink-3">고르지 않으면 매일</span>
                        </legend>
                        <div className="flex gap-1.5">
                            {DAYS.map(([code, label]) => {
                                const on = draft.days.includes(code);
                                return (
                                    <button
                                        key={code}
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => toggleDay(code)}
                                        className={`h-11 flex-1 rounded-xl text-[13px] ${on ? "bg-brand font-bold text-on-brand" : "bg-muted-bg text-body"}`}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                        {form.fields.days && <span className="mt-1 block text-[13px] text-danger-fg">{form.fields.days}</span>}
                    </fieldset>
                    {editing && (
                        <div className="flex items-center justify-between text-[13px] font-medium text-body">
                            켜기
                            <Switch checked={draft.enabled} onChange={(enabled) => setDraft({ ...draft, enabled })} label="루틴 켜기" />
                        </div>
                    )}
                    <ErrorText>{form.error || (sheet ? error : "")}</ErrorText>
                    <SheetActions
                        onCancel={close}
                        busy={form.busy}
                        submitLabel={editing ? "저장" : "추가"}
                        extra={
                            editing && (
                                <button type="button" onClick={remove} className={`${dangerButton} self-center`}>
                                    루틴 삭제
                                </button>
                            )
                        }
                    />
                </form>
            </Sheet>
        </Page>
    );
}
