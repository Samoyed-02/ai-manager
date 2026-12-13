"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { logout } from "@/lib/api";
import { Icon, Page, SectionLabel, setTheme, Switch, type ThemePref, useThemePref } from "@/lib/ui";
import { setWheelPrefs, useWheelPrefs } from "@/lib/wheel";

const THEMES: readonly (readonly [ThemePref, string])[] = [
    ["system", "기기 설정"],
    ["light", "밝게"],
    ["dark", "어둡게"],
];

const noSubscribe = () => () => {};
const hasToken = () => {
    try {
        return !!localStorage.getItem("token");
    } catch {
        return false;
    }
};

/** 하나만 고르는 칸 묶음 (테마, 손잡이 위치) */
function Segmented<T extends string>({ labelId, options, value, onChange }: { labelId: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
    return (
        <div role="radiogroup" aria-labelledby={labelId} className="mt-3 flex gap-1 rounded-xl bg-muted-bg p-1">
            {options.map(([v, label]) => (
                <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={value === v}
                    onClick={() => onChange(v)}
                    className={`h-11 flex-1 rounded-[10px] text-sm ${value === v ? "bg-brand font-bold text-on-brand" : "font-medium text-ink-2"}`}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}

const rowClass = "flex min-h-13 items-center gap-2 border-b border-line-soft px-4 text-[15px] last:border-b-0";

export default function SettingsPage() {
    const theme = useThemePref();
    const wheel = useWheelPrefs();
    const signedIn = useSyncExternalStore(noSubscribe, hasToken, () => false);

    return (
        <Page title="설정">
            <SectionLabel>한손 메뉴</SectionLabel>
            <section className="flex flex-col gap-4 rounded-[18px] bg-surface p-4">
                <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold">돌림판 메뉴</p>
                        <p className="mt-0.5 text-[13px] text-ink-2">화면 가장자리에서 안쪽으로 밀고, 손가락을 뗀 채로 위아래로 돌려요</p>
                    </div>
                    <Switch checked={wheel.enabled} onChange={(enabled) => setWheelPrefs({ enabled })} label="돌림판 메뉴" />
                </div>
                {wheel.enabled && (
                    <>
                        <div>
                            <p id="side-label" className="text-[15px] font-bold">
                                손잡이 위치
                            </p>
                            <Segmented
                                labelId="side-label"
                                options={[
                                    ["left", "왼쪽"],
                                    ["right", "오른쪽"],
                                ]}
                                value={wheel.side}
                                onChange={(side) => setWheelPrefs({ side })}
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-[15px] font-bold">넘어갈 때 진동</p>
                                <p className="mt-0.5 text-[13px] text-ink-2">아이폰은 웹에서 진동을 지원하지 않아요</p>
                            </div>
                            <Switch checked={wheel.haptics} onChange={(haptics) => setWheelPrefs({ haptics })} label="넘어갈 때 진동" />
                        </div>
                    </>
                )}
            </section>

            <SectionLabel>화면</SectionLabel>
            <section className="rounded-[18px] bg-surface p-4">
                <p id="theme-label" className="text-[15px] font-bold">
                    테마
                </p>
                <p className="mt-0.5 text-[13px] text-ink-2">기기 설정을 고르면 휴대폰의 밝기 모드를 따라가요</p>
                <Segmented labelId="theme-label" options={THEMES} value={theme} onChange={setTheme} />
            </section>

            <SectionLabel>계정</SectionLabel>
            <section className="overflow-hidden rounded-[18px] bg-surface">
                {(
                    [
                        ["/memories", "기억 관리"],
                        ["/devices", "로그인한 기기"],
                    ] as const
                ).map(([href, label]) => (
                    <Link key={href} href={href} className={rowClass}>
                        <span className="flex-1">{label}</span>
                        <Icon name="chevron-right" size={18} className="text-ink-3" />
                    </Link>
                ))}
                {signedIn ? (
                    <button type="button" onClick={() => window.confirm("이 기기에서 로그아웃할까요?") && logout()} className={`${rowClass} w-full font-bold text-danger-fg`}>
                        로그아웃
                    </button>
                ) : (
                    <Link href="/login" className={`${rowClass} font-bold text-accent`}>
                        로그인
                    </Link>
                )}
            </section>
        </Page>
    );
}
