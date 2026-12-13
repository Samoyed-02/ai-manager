"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/lib/ui";

/* 한손 돌림판 메뉴: 가장자리 손잡이를 누른 채 위아래로 움직이면(또는 잠깐 누르고 있으면) 반원 돌림판이 열리고,
   손가락을 뗀 채로 위아래로 움직이면 돌아가며, 손을 떼면 가운데 메뉴로 넘어간다 */

export const WHEEL_ITEMS = [
    ["/memories", "기억"],
    ["/goals", "목표"],
    ["/routines", "루틴"],
    ["/activities", "활동 기록"],
    ["/reviews", "주간 회고"],
    ["/docs", "문서함"],
    ["/notifications", "알림"],
] as const;

const R = 210; // 원판 반지름
const ORBIT = 150; // 글자가 놓이는 반지름
const STEP_DEG = 24; // 메뉴 사이 각도
const STEP_PX = 56; // 손가락을 이만큼 움직이면 한 칸 돈다
// 가로로 밀어서 열면 아이폰의 '뒤로 가기'(왼쪽 끝에서 오른쪽으로 밀기)와 겹친다. 그래서 세로 움직임이나 길게 누르기로만 연다
const OPEN_PX = 8; // 손잡이를 누른 채 위아래로 이만큼 움직이면 열린다
const HOLD_MS = 200; // 또는 이만큼 누르고 있으면 열린다
const SIDEWAYS_PX = 12; // 열리기 전에 가로로 이만큼 움직이면 돌림판이 아니라 다른 몸짓으로 본다
const CANCEL_PX = 120; // 열린 뒤 손가락을 화면 안쪽으로 이만큼 빼면 닫힌다

/* ---------- 설정 (설정 화면 「한손 메뉴」) ---------- */
export type WheelPrefs = { enabled: boolean; side: "left" | "right"; haptics: boolean };
const DEFAULT: WheelPrefs = { enabled: true, side: "right", haptics: true };
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: WheelPrefs } = { raw: null, value: DEFAULT };

function readPrefs(): WheelPrefs {
    let raw: string | null = null;
    try {
        raw = localStorage.getItem("wheel");
    } catch {}
    // 같은 값이면 같은 객체를 돌려준다 (useSyncExternalStore가 매번 다시 그리지 않게)
    if (raw === cache.raw) return cache.value;
    let value = DEFAULT;
    try {
        const v = JSON.parse(raw ?? "null");
        if (v && typeof v === "object") value = { enabled: v.enabled !== false, side: v.side === "left" ? "left" : "right", haptics: v.haptics !== false };
    } catch {}
    cache = { raw, value };
    return value;
}

export function setWheelPrefs(patch: Partial<WheelPrefs>) {
    try {
        localStorage.setItem("wheel", JSON.stringify({ ...readPrefs(), ...patch }));
    } catch {}
    listeners.forEach((f) => f());
}

export const useWheelPrefs = () =>
    useSyncExternalStore(
        (f) => {
            listeners.add(f);
            return () => listeners.delete(f);
        },
        readPrefs,
        () => DEFAULT,
    );

/* ---------- 돌림판 ---------- */
type Spin = { cy: number; y0: number; start: number; pos: number; cancel: boolean };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const last = WHEEL_ITEMS.length - 1;

export function WheelMenu() {
    const prefs = useWheelPrefs();
    const router = useRouter();
    const path = usePathname();
    const [spin, setSpin] = useState<Spin | null>(null);
    const spinRef = useRef<Spin | null>(null);
    const handleRef = useRef<HTMLSpanElement>(null);
    const on = prefs.enabled && path !== "/login";
    const right = prefs.side === "right";

    useEffect(() => {
        if (!on) return;
        let touch: { x: number; y: number; id: number } | null = null;
        let hold: ReturnType<typeof setTimeout> | undefined;
        const fromEdge = (x: number) => (right ? innerWidth - x : x);
        const update = (s: Spin | null) => {
            spinRef.current = s;
            setSpin(s);
        };
        const open = (y: number) => {
            clearTimeout(hold);
            const here = WHEEL_ITEMS.findIndex(([href]) => href === path);
            const start = here >= 0 ? here : Math.floor(last / 2);
            // y0는 처음 누른 곳: 열리기 전에 움직인 만큼도 바로 돌아간다
            update({ cy: clamp(y, 140, innerHeight - 140), y0: y, start, pos: start, cancel: false });
            if (prefs.haptics && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
        };

        const onStart = (e: TouchEvent) => {
            const t = e.touches[0];
            clearTimeout(hold);
            touch = e.touches.length === 1 && handleRef.current?.contains(e.target as Node) ? { x: t.clientX, y: t.clientY, id: t.identifier } : null;
            if (touch) {
                const y = touch.y;
                hold = setTimeout(() => touch && !spinRef.current && open(y), HOLD_MS);
            }
        };
        const onMove = (e: TouchEvent) => {
            const t = touch && [...e.changedTouches].find((c) => c.identifier === touch!.id);
            if (!touch || !t) return;
            const s = spinRef.current;
            if (!s) {
                const dx = Math.abs(t.clientX - touch.x);
                const dy = Math.abs(t.clientY - touch.y);
                if (dx > SIDEWAYS_PX && dx > dy) {
                    clearTimeout(hold); // 가로 몸짓(뒤로 가기 등)은 건드리지 않는다
                    touch = null;
                    return;
                }
                if (dy < OPEN_PX) return;
                open(touch.y);
            }
            e.preventDefault(); // 돌리는 동안 화면이 스크롤되지 않게
            const cur = spinRef.current!;
            // 다이얼처럼: 아래로 끌면 위쪽 메뉴가 가운데로 온다
            const pos = clamp(cur.start - (t.clientY - cur.y0) / STEP_PX, 0, last);
            const cancel = fromEdge(t.clientX) > CANCEL_PX;
            // 브라우저는 화면을 한 번이라도 누른 뒤에만 진동을 허용한다
            if (Math.round(pos) !== Math.round(cur.pos) && prefs.haptics && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
            update({ ...cur, pos, cancel });
        };
        const onEnd = (e: TouchEvent) => {
            clearTimeout(hold);
            const s = spinRef.current;
            touch = null;
            if (!s) return;
            update(null);
            const href = WHEEL_ITEMS[Math.round(s.pos)][0];
            if (e.type === "touchend" && !s.cancel && href !== path) router.push(href);
        };

        addEventListener("touchstart", onStart, { passive: true });
        addEventListener("touchmove", onMove, { passive: false });
        addEventListener("touchend", onEnd);
        addEventListener("touchcancel", onEnd);
        return () => {
            removeEventListener("touchstart", onStart);
            removeEventListener("touchmove", onMove);
            removeEventListener("touchend", onEnd);
            removeEventListener("touchcancel", onEnd);
            clearTimeout(hold);
            spinRef.current = null;
        };
    }, [on, right, prefs.haptics, path, router]);

    if (!on) return null;
    const sign = right ? -1 : 1; // 글자는 화면 안쪽으로
    const selected = spin && !spin.cancel ? Math.round(spin.pos) : -1;

    return (
        <>
            {/* 손잡이: 엄지로 누르는 곳. 누르는 영역은 32×96px, 보이는 탭은 그 안쪽 가장자리.
                touch-action:none이라 여기서 시작한 움직임은 스크롤되지 않는다 */}
            <span
                ref={handleRef}
                aria-hidden="true"
                className={`fixed top-[55%] z-40 flex h-24 w-8 -translate-y-1/2 touch-none items-center select-none [-webkit-touch-callout:none] ${right ? "right-0 justify-end pr-1" : "left-0 justify-start pl-1"}`}
            >
                <span className="h-20 w-2 rounded-full bg-accent opacity-50" />
            </span>
            {spin && (
                // 터치 동작을 돕는 보조 메뉴라 화면 읽기 프로그램에는 숨긴다 (같은 메뉴가 홈·설정에 있다)
                <div aria-hidden="true" className="fixed inset-0 z-50 overflow-hidden bg-(--overlay) select-none">
                    <div
                        className="absolute rounded-full border-[1.5px] border-line bg-surface shadow-[0_10px_40px_var(--glow)]"
                        style={{ width: 2 * R, height: 2 * R, top: spin.cy - R, [right ? "right" : "left"]: -R }}
                    >
                        <span className="absolute inset-[70px] rounded-full border border-dashed border-line-soft" />
                        {WHEEL_ITEMS.map(([href, label], i) => {
                            const k = i - spin.pos;
                            if (Math.abs(k) > 3.5) return null;
                            const a = (k * STEP_DEG * Math.PI) / 180;
                            const style = { left: R + sign * ORBIT * Math.cos(a), top: R + ORBIT * Math.sin(a), opacity: i === selected ? 1 : Math.max(0.35, 1 - Math.abs(k) * 0.22) };
                            return (
                                <span
                                    key={href}
                                    style={style}
                                    className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap ${i === selected ? "flex h-12 w-31 items-center justify-center rounded-full border-[1.5px] border-accent bg-brand text-[17px] font-bold text-on-brand" : "text-[15px] font-medium text-ink"}`}
                                >
                                    {label}
                                </span>
                            );
                        })}
                        <span className="absolute top-1/2 left-1/2 flex size-26 -translate-1/2 items-center justify-center rounded-full border-[1.5px] border-accent bg-[radial-gradient(circle,#a9dddf_0%,#85ced1_70%)] text-on-brand">
                            <Icon name="updown" size={28} strokeWidth={2.2} className={right ? "-translate-x-6" : "translate-x-6"} />
                        </span>
                    </div>
                    <div
                        className={`absolute w-61 rounded-2xl break-keep border-[1.5px] border-line bg-surface px-3.5 py-3 text-ink shadow-[0_6px_20px_var(--glow)] ${right ? "right-6" : "left-6"}`}
                        style={{ top: Math.max(16, spin.cy - R - 100) }}
                    >
                        <p className="text-base font-bold">
                            손가락을 떼지 말고
                            <br />
                            위아래로 돌려요
                        </p>
                        <p className="mt-1.5 text-[13px] text-ink-2">
                            {spin.cancel ? "놓으면 닫혀요" : `놓으면 ‘${WHEEL_ITEMS[selected][1]}’(으)로 넘어가요`}
                            <br />
                            화면 안쪽으로 빼면 닫혀요
                        </p>
                    </div>
                </div>
            )}
        </>
    );
}
