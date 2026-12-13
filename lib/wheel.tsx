"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/lib/ui";

/* 한손 돌림판 메뉴: 화면 가장자리에서 안쪽으로 밀면 반원 돌림판이 열리고,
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
const EDGE = 24; // 가장자리에서 이 안쪽에서 시작한 터치만 받는다
const OPEN_PX = 16; // 안쪽으로 이만큼 밀면 열린다
const CANCEL_PX = 10; // 가장자리로 이만큼 되돌리면 닫힌다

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
    const on = prefs.enabled && path !== "/login";
    const right = prefs.side === "right";

    useEffect(() => {
        if (!on) return;
        let touch: { x: number; y: number; id: number } | null = null;
        const fromEdge = (x: number) => (right ? innerWidth - x : x);
        const update = (s: Spin | null) => {
            spinRef.current = s;
            setSpin(s);
        };

        const onStart = (e: TouchEvent) => {
            const t = e.touches[0];
            touch = e.touches.length === 1 && fromEdge(t.clientX) <= EDGE ? { x: t.clientX, y: t.clientY, id: t.identifier } : null;
        };
        const onMove = (e: TouchEvent) => {
            const t = touch && [...e.changedTouches].find((c) => c.identifier === touch!.id);
            if (!touch || !t) return;
            const s = spinRef.current;
            if (!s) {
                const inward = fromEdge(t.clientX) - fromEdge(touch.x);
                const dy = Math.abs(t.clientY - touch.y);
                if (dy > inward && dy > 8) touch = null; // 세로로 먼저 움직이면 평소 스크롤
                if (!touch || inward < OPEN_PX) return;
                const here = WHEEL_ITEMS.findIndex(([href]) => href === path);
                const start = here >= 0 ? here : Math.floor(last / 2);
                update({ cy: clamp(t.clientY, 140, innerHeight - 140), y0: t.clientY, start, pos: start, cancel: false });
                e.preventDefault();
                return;
            }
            e.preventDefault(); // 돌리는 동안 화면이 스크롤되지 않게
            // 다이얼처럼: 아래로 끌면 위쪽 메뉴가 가운데로 온다
            const pos = clamp(s.start - (t.clientY - s.y0) / STEP_PX, 0, last);
            const cancel = fromEdge(t.clientX) < CANCEL_PX;
            // 브라우저는 화면을 한 번이라도 누른 뒤에만 진동을 허용한다
            if (Math.round(pos) !== Math.round(s.pos) && prefs.haptics && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
            update({ ...s, pos, cancel });
        };
        const onEnd = (e: TouchEvent) => {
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
            spinRef.current = null;
        };
    }, [on, right, prefs.haptics, path, router]);

    if (!on) return null;
    const sign = right ? -1 : 1; // 글자는 화면 안쪽으로
    const selected = spin && !spin.cancel ? Math.round(spin.pos) : -1;

    return (
        <>
            {/* 손잡이: 여기서 밀면 열린다는 표시 */}
            <span aria-hidden="true" className={`pointer-events-none fixed top-[55%] z-40 h-16 w-[5px] -translate-y-1/2 rounded-full bg-line opacity-60 ${right ? "right-[3px]" : "left-[3px]"}`} />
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
                            가장자리로 되돌리면 닫혀요
                        </p>
                    </div>
                </div>
            )}
        </>
    );
}
