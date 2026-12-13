"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, apiFetch, splitErrors } from "@/lib/api";

// 색·크기는 Figma 「Soopi」 컴포넌트와 같다. 색 이름은 globals.css의 @theme 참고
export const inputClass =
    "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] outline-none placeholder:text-ink-3 focus:border-accent aria-invalid:border-danger-fg";
export const primaryButton =
    "btn-3d inline-flex h-13 items-center justify-center gap-2 rounded-full bg-brand px-5 text-[15px] font-bold text-on-brand disabled:opacity-40";
const smallButton = "btn-soft inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold disabled:opacity-40";
export const subtleButton = `${smallButton} bg-brand-subtle text-on-subtle`;
export const neutralButton = `${smallButton} bg-muted-bg text-body`;
export const dangerButton = `${smallButton} bg-danger-bg text-danger-fg`;
export const cardClass = "rounded-[18px] bg-surface p-4";
export const proseClass =
    "prose dark:prose-invert max-w-none prose-pre:overflow-x-auto prose-code:before:content-none prose-code:after:content-none";

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString("ko-KR");

const two = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
/** 목록용 짧은 시각: "오늘 14:12", "어제 20:40", "12. 11. 20:40" */
export function formatWhen(iso: string, withTime = true) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const time = withTime ? ` ${two(d.getHours())}:${two(d.getMinutes())}` : "";
    if (dayKey(d) === dayKey(today)) return withTime ? `오늘${time}` : "오늘";
    if (dayKey(d) === dayKey(yesterday)) return withTime ? `어제${time}` : "어제";
    return `${two(d.getMonth() + 1)}. ${two(d.getDate())}.${time}`;
}
/** 남은 날 → "D-3", "D-day", "D+2" */
export const dday = (days: number) => (days === 0 ? "D-day" : days > 0 ? `D-${days}` : `D+${-days}`);

/** 90 → "1시간 30분" (서버 formatMinutes와 같은 표기) */
export function formatMinutes(minutes: number) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h === 0 ? `${m}분` : m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export const ACTIVITY_CATEGORIES = { STUDY: "공부", EXERCISE: "운동", WORK: "일", OTHER: "기타" } as const;
export type ActivityCategory = keyof typeof ACTIVITY_CATEGORIES;
export const CATEGORY_TONE: Record<ActivityCategory, Tone> = { STUDY: "brand", EXERCISE: "success", WORK: "info", OTHER: "neutral" };
/** 활동 막대의 분류 색과 그 위 글자색. 두 테마에서 같다 */
export const CATEGORY_BAR: Record<ActivityCategory, string> = {
    STUDY: "bg-cat-study text-white",
    EXERCISE: "bg-cat-exercise text-on-brand",
    WORK: "bg-cat-work text-on-brand",
    OTHER: "bg-cat-other text-on-brand",
};

export type TaskStatus = "PENDING" | "RUNNING" | "DONE" | "FAILED";
export type Task = {
    id: string;
    instruction: string;
    status: TaskStatus;
    error: string | null;
    createdAt: string;
    documentId: string | null;
};
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
    PENDING: "대기",
    RUNNING: "작성 중",
    DONE: "완료",
    FAILED: "실패",
};
export const TASK_STATUS_TONE: Record<TaskStatus, Tone> = { PENDING: "neutral", RUNNING: "warning", DONE: "success", FAILED: "danger" };

/* ---------- 아이콘 (Figma 「Soopi 아이콘」과 같은 24px 선 아이콘) ---------- */
const ICONS = {
    "chevron-left": <path d="M15 18l-6-6 6-6" />,
    "chevron-right": <path d="M9 18l6-6-6-6" />,
    "chevron-down": <path d="M6 9l6 6 6-6" />,
    close: <path d="M18 6L6 18M6 6l12 12" />,
    plus: <path d="M12 5v14M5 12h14" />,
    check: <path d="M20 6L9 17l-5-5" />,
    "arrow-up": <path d="M12 19V5M5 12l7-7 7 7" />,
    "phone-off": <path d="M3 15c5-5 13-5 18 0l-2.5 2.5-3-1.5v-3a10 10 0 0 0-7 0v3l-3 1.5z" />,
    mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3" />,
    bell: <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />,
    "bar-chart": <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
    activity: <path d="M3 12h4l3 8 4-16 3 8h4" />,
    repeat: <path d="M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />,
    "log-in": <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
    star: <path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z" />,
    target: (
        <>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="4" />
        </>
    ),
    clock: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </>
    ),
    message: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
    file: <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5" />,
    calendar: (
        <>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
        </>
    ),
    smartphone: (
        <>
            <rect x="6" y="2" width="12" height="20" rx="2" />
            <path d="M11 18h2" />
        </>
    ),
    settings: (
        <>
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
        </>
    ),
    updown: <path d="M8 9l4-4 4 4M8 15l4 4 4-4" />,
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
    sun: (
        <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
    ),
    monitor: (
        <>
            <rect x="2" y="4" width="20" height="13" rx="2" />
            <path d="M8 21h8M12 17v4" />
        </>
    ),
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, strokeWidth = 2, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`shrink-0 ${className ?? ""}`}
        >
            {ICONS[name]}
        </svg>
    );
}

/* ---------- 테마. 저장한 값이 없으면 기기 설정(layout.tsx의 인라인 스크립트가 따라간다) ---------- */
export type ThemePref = "system" | "light" | "dark";
const themeListeners = new Set<() => void>();
const readTheme = (): ThemePref => {
    try {
        const v = localStorage.getItem("theme");
        return v === "light" || v === "dark" ? v : "system";
    } catch {
        return "system";
    }
};
export function setTheme(pref: ThemePref) {
    try {
        if (pref === "system") localStorage.removeItem("theme");
        else localStorage.setItem("theme", pref);
    } catch {}
    document.documentElement.dataset.theme = pref === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;
    themeListeners.forEach((f) => f());
}
export const useThemePref = () =>
    useSyncExternalStore(
        (f) => {
            themeListeners.add(f);
            return () => themeListeners.delete(f);
        },
        readTheme,
        () => "system" as const,
    );

/** 밝은/어두운 화면 바꾸기. 아이콘·이름은 CSS(dark:)로 고르므로 서버 렌더와 어긋나지 않는다 */
export function ThemeToggle() {
    const toggle = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    return (
        <button type="button" onClick={toggle} className="flex size-11 items-center justify-center rounded-full text-ink">
            <Icon name="moon" size={22} strokeWidth={1.8} className="dark:hidden" />
            <Icon name="sun" size={22} strokeWidth={1.8} className="hidden dark:block" />
            <span className="sr-only dark:hidden">어두운 화면으로 바꾸기</span>
            <span className="sr-only hidden dark:inline">밝은 화면으로 바꾸기</span>
        </button>
    );
}

/* ---------- 화면 틀 ---------- */
export function BackLink({ href = "/" }: { href?: string }) {
    return (
        <Link href={href} aria-label="홈으로" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
            <Icon name="chevron-left" />
        </Link>
    );
}

/** 뒤로가기 + 제목 헤더가 있는 기본 화면. action은 제목 오른쪽, intro는 제목 아래 설명 */
export function Page({ title, action, intro, children }: { title: string; action?: ReactNode; intro?: ReactNode; children: ReactNode }) {
    return (
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-3 pb-28">
            <header className="flex items-center gap-3">
                <BackLink />
                <h1 className="min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">{title}</h1>
                {action}
            </header>
            {intro && <p className="-mt-2 px-1 text-[13px] leading-normal text-ink-2">{intro}</p>}
            {children}
        </main>
    );
}

export function SectionLabel({ children }: { children: ReactNode }) {
    return <h2 className="-mb-2 px-1 pt-1 text-[13px] font-bold text-ink-2">{children}</h2>;
}

export function EmptyText({ children }: { children: ReactNode }) {
    return <p className="py-10 text-center text-sm text-ink-3">{children}</p>;
}

export function FootNote({ children }: { children: ReactNode }) {
    return <p className="mt-auto pt-4 text-center text-xs text-ink-3">{children}</p>;
}

/* ---------- 작은 부품 ---------- */
export type Tone = "brand" | "success" | "warning" | "danger" | "neutral" | "info";
const BADGE_TONE: Record<Tone, [string, string]> = {
    brand: ["bg-brand-subtle text-on-subtle", "bg-accent"],
    success: ["bg-success-bg text-success-fg", "bg-success-dot"],
    warning: ["bg-warning-bg text-warning-fg", "bg-warning-dot"],
    danger: ["bg-danger-bg text-danger-fg", "bg-danger-dot"],
    neutral: ["bg-neutral-bg text-body", "bg-neutral-dot"],
    info: ["bg-info-bg text-info-fg", "bg-info-dot"],
};
export const TONE_BAR: Record<Tone, string> = {
    brand: "bg-accent",
    success: "bg-success-dot",
    warning: "bg-warning-dot",
    danger: "bg-danger-dot",
    neutral: "bg-neutral-dot",
    info: "bg-info-dot",
};

export function Badge({ tone, dot, children }: { tone: Tone; dot?: boolean; children: ReactNode }) {
    const [box, dotClass] = BADGE_TONE[tone];
    return (
        <span className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold ${box}`}>
            {dot && <span className={`size-1.5 rounded-full ${dotClass}`} />}
            {children}
        </span>
    );
}

export function ProgressBar({ value, tone = "brand", className = "h-2" }: { value: number; tone?: Tone; className?: string }) {
    const track = tone === "success" ? "bg-success-bg" : tone === "brand" ? "bg-brand-track" : "bg-divider";
    return (
        <div className={`overflow-hidden rounded-full ${track} ${className}`}>
            <div className={`h-full rounded-full ${TONE_BAR[tone]}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
        </div>
    );
}

/** 필터 칩 한 줄. 하나만 선택된다 */
export function ChipGroup<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
    return (
        <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {options.map(([v, text]) => {
                const on = v === value;
                return (
                    <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange(v)}
                        className={`h-11 shrink-0 rounded-full border px-4 text-[13px] ${on ? "border-ink bg-ink font-bold text-page" : "border-line bg-surface font-medium text-body"}`}
                    >
                        {text}
                    </button>
                );
            })}
        </div>
    );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative h-8 w-13 shrink-0 rounded-full transition-colors after:absolute after:-inset-1.5 after:content-[''] disabled:opacity-50 ${checked ? "bg-accent" : "bg-switch-off"}`}
        >
            <span className={`absolute top-[3px] size-[26px] rounded-full bg-white shadow-sm transition-[left] ${checked ? "left-[23px]" : "left-[3px]"}`} />
        </button>
    );
}

/** 화면 오른쪽 아래의 추가 버튼 */
export function Fab({ onClick, children }: { onClick: () => void; children: ReactNode }) {
    return (
        <button
            onClick={onClick}
            className="fixed right-[max(1.25rem,calc(50vw-17rem))] bottom-[max(2rem,env(safe-area-inset-bottom))] btn-3d z-10 flex h-14 items-center gap-2 rounded-full bg-brand pr-6 pl-5 text-[15px] font-bold text-on-brand"
        >
            <Icon name="plus" />
            {children}
        </button>
    );
}

/** 물결 두 겹. 부모는 relative + overflow-hidden. 앞 물결이 캐릭터 발을 덮어 물에 서 있는 것처럼 보인다 */
export function Waves({ height = 30 }: { height?: number }) {
    return (
        <>
            <svg viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 w-full" style={{ height }}>
                <path d="M0 16 C48 4 97 4 146 16 S243 30 292 16 S360 6 390 12 V40 H0Z" fill="var(--wave-back)" />
            </svg>
            <svg viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 z-[2] w-full" style={{ height: height - 10 }}>
                <path d="M0 22 C60 10 120 32 195 20 S320 8 390 22 V40 H0Z" fill="var(--wave-front)" />
            </svg>
        </>
    );
}

/** 아래에서 올라오는 입력 시트. 바깥(배경)을 누르거나 Esc로 닫힌다 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const d = ref.current;
        if (!d) return;
        if (open && !d.open) d.showModal();
        if (!open && d.open) d.close();
    }, [open]);
    return (
        <dialog
            ref={ref}
            aria-label={title}
            onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && onClose()}
            className="sheet"
        >
            <div className="flex flex-col gap-4 px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
                <span className="h-1 w-10 self-center rounded-full bg-line" />
                <h2 className="text-lg font-extrabold">{title}</h2>
                {children}
            </div>
        </dialog>
    );
}

/** 시트 안의 선택 칩(분류 고르기 등) */
export function ChoiceChips<T extends string>({ legend, options, value, onChange, error }: { legend: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; error?: string }) {
    return (
        <fieldset>
            <legend className="mb-2 text-[13px] font-medium text-body">{legend}</legend>
            <div className="flex flex-wrap gap-2">
                {options.map(([v, text]) => (
                    <button
                        key={v}
                        type="button"
                        aria-pressed={v === value}
                        onClick={() => onChange(v)}
                        className={`h-11 rounded-full px-3.5 text-[13px] ${v === value ? "bg-brand font-bold text-on-brand" : "bg-muted-bg text-body"}`}
                    >
                        {text}
                    </button>
                ))}
            </div>
            {error && <span className="mt-1 block text-[13px] text-danger-fg">{error}</span>}
        </fieldset>
    );
}

export function ErrorText({ children }: { children?: string }) {
    return (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2.5 text-[13px] text-danger-fg empty:hidden">
            {children}
        </p>
    );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-body">
            <span>
                {label}
                {hint && <span className="ml-1.5 font-normal text-ink-3">{hint}</span>}
            </span>
            {children}
            {error && <span className="font-normal text-danger-fg">{error}</span>}
        </label>
    );
}

/** 시트 맨 아래의 취소 + 저장 버튼 */
export function SheetActions({ onCancel, busy, submitLabel, extra }: { onCancel: () => void; busy: boolean; submitLabel: string; extra?: ReactNode }) {
    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={onCancel} className="btn-soft h-13 rounded-full bg-muted-bg text-[15px] font-bold text-body">
                    취소
                </button>
                <button type="submit" disabled={busy} className="btn-3d h-13 rounded-full bg-brand text-[15px] font-bold text-on-brand disabled:opacity-40">
                    {submitLabel}
                </button>
            </div>
            {extra}
        </div>
    );
}

/** GET path 목록. path가 바뀌면 다시 불러온다 */
export function useList<T>(path: string | null) {
    const [items, setItems] = useState<T[] | null>(null);
    const [error, setError] = useState("");
    const reload = useCallback(
        () =>
            path
                ? apiFetch(path)
                      .then((r) => r.json())
                      .then((v: T[]) => {
                          setItems(v);
                          setError("");
                      })
                      .catch((e) => setError(splitErrors(e, []).form))
                : Promise.resolve(),
        [path],
    );
    useEffect(() => {
        reload();
    }, [reload]);
    return { items, error, setError, reload };
}

/** 저장 요청을 보내고 400의 fields를 입력란별로 나눠 둔다 */
export function useForm(inputs: string[]) {
    const [busy, setBusy] = useState(false);
    const [fields, setFields] = useState<Record<string, string>>({});
    const [error, setError] = useState("");
    const submit = async (action: () => Promise<unknown>) => {
        setBusy(true);
        setFields({});
        setError("");
        try {
            await action();
            return true;
        } catch (e) {
            const split = splitErrors(e, inputs);
            setFields(split.fields);
            setError(split.form);
            return false;
        } finally {
            setBusy(false);
        }
    };
    const reset = () => {
        setFields({});
        setError("");
    };
    return { busy, fields, error, submit, reset };
}

export async function sendJson(path: string, method: "POST" | "PUT", body: unknown) {
    return apiFetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

/** 확인 창을 띄우고 삭제한다. 이미 지워져 404면 삭제된 것으로 본다. 취소하면 false */
export async function confirmDelete(path: string, question: string) {
    if (!window.confirm(question)) return false;
    try {
        await apiFetch(path, { method: "DELETE" });
    } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    return true;
}
