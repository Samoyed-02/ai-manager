"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { logout, splitErrors } from "@/lib/api";
import { currentSubscription, disablePush, enablePush, pushAvailable, pushEnv, type PushView, pushView } from "@/lib/push";
import { ErrorText, Icon, neutralButton, Page, primaryButton, SectionLabel, setTheme, Switch, type ThemePref, useThemePref } from "@/lib/ui";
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

/** 휴대폰 알림(웹 푸시). 서버에 푸시 키가 없으면 통째로 숨긴다 */
function PushSection() {
    const [view, setView] = useState<PushView | "hidden" | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let stopped = false;
        (async () => {
            try {
                if (!(await pushAvailable())) return void (stopped || setView("hidden"));
                const env = pushEnv();
                const sub = env.supported && env.permission === "granted" ? await currentSubscription() : null;
                if (!stopped) setView(pushView({ ...env, subscribed: !!sub }));
            } catch (e) {
                if (!stopped) setError(splitErrors(e, []).form);
            }
        })();
        return () => {
            stopped = true;
        };
    }, []);

    const run = async (action: () => Promise<PushView>) => {
        setBusy(true);
        setError("");
        try {
            setView(await action());
        } catch (e) {
            setError(splitErrors(e, []).form);
        } finally {
            setBusy(false);
        }
    };
    const turnOn = () => run(async () => ((await enablePush()) ? "on" : pushView({ ...pushEnv(), subscribed: false })));
    const turnOff = () => run(async () => (await disablePush(), "off"));

    if (view === "hidden" || (view === null && !error)) return null;
    return (
        <>
            <SectionLabel>알림</SectionLabel>
            <section className="flex flex-col gap-3 rounded-[18px] bg-surface p-4">
                <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold">휴대폰 알림</p>
                        <p className="mt-0.5 text-[13px] text-ink-2">
                            {view === "on" ? "켜져 있어요. 목표 마감과 루틴 소식이 이 기기로 와요" : "목표 마감과 루틴 소식을 휴대폰 알림으로 받아요"}
                        </p>
                    </div>
                    {view === "on" && (
                        <button type="button" onClick={turnOff} disabled={busy} className={neutralButton}>
                            끄기
                        </button>
                    )}
                </div>
                {view === "off" && (
                    <button type="button" onClick={turnOn} disabled={busy} className={primaryButton}>
                        <Icon name="bell" size={18} />
                        {busy ? "켜는 중…" : "휴대폰 알림 켜기"}
                    </button>
                )}
                {view === "install" && (
                    <div className="rounded-xl bg-muted-bg p-3.5 text-[13px] leading-relaxed text-body">
                        <p className="font-bold text-ink">아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요</p>
                        <ol className="mt-1.5 list-decimal pl-4.5">
                            <li>사파리 아래쪽 공유 버튼을 누르고 「홈 화면에 추가」를 골라요</li>
                            <li>홈 화면에 생긴 수피 앱을 열어요</li>
                            <li>비밀번호와 인증 코드로 한 번 더 로그인해요 (앱과 사파리는 로그인이 따로예요)</li>
                            <li>설정에서 휴대폰 알림을 켜요</li>
                        </ol>
                    </div>
                )}
                {view === "unsupported" && <p className="text-[13px] text-ink-2">이 브라우저에서는 휴대폰 알림을 받을 수 없어요. 아이폰은 iOS 16.4 이상이 필요해요.</p>}
                {view === "denied" && (
                    <p className="rounded-xl bg-muted-bg p-3.5 text-[13px] leading-relaxed text-body">
                        알림 권한이 꺼져 있어요. 아이폰 <b className="text-ink">설정 → 알림 → 수피</b>에서 알림 허용을 켠 뒤 이 화면을 다시 열어 주세요.
                    </p>
                )}
                <ErrorText>{error}</ErrorText>
            </section>
        </>
    );
}

const rowClass = "flex min-h-13 items-center gap-2 border-b border-line-soft px-4 text-[15px] last:border-b-0";

export default function SettingsPage() {
    const theme = useThemePref();
    const wheel = useWheelPrefs();
    const signedIn = useSyncExternalStore(noSubscribe, hasToken, () => false);

    return (
        <Page title="설정">
            {signedIn && <PushSection />}

            <SectionLabel>한손 메뉴</SectionLabel>
            <section className="flex flex-col gap-4 rounded-[18px] bg-surface p-4">
                <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold">돌림판 메뉴</p>
                        <p className="mt-0.5 text-[13px] text-ink-2">가장자리 손잡이를 누른 채 위아래로 움직여 돌리고, 손을 떼면 넘어가요</p>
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
