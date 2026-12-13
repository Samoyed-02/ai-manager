"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { ApiError, login, loginDemo } from "@/lib/api";
import { DEMO } from "@/lib/demo";
import { Waves } from "@/lib/ui";

const inputClass = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none placeholder:text-ink-3 focus:border-accent aria-invalid:border-danger-fg";
const labelClass = "flex flex-col gap-1.5 text-[13px] font-medium text-body";
const fieldError = "font-normal text-danger-fg";
const submitClass = "btn-3d h-14 w-full rounded-full bg-brand text-base font-bold text-on-brand disabled:opacity-40";

function Hero({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="flex flex-col items-center text-center">
            {/* 화면 폭 전체의 물결 띠. 수피가 물 위에 서서 손을 흔든다 */}
            <div className="relative -mx-6 h-[clamp(10rem,24vh,13rem)] self-stretch overflow-hidden bg-gradient-to-b from-page to-(--pool-1)">
                <Image src="/soopi.png" alt="" width={392} height={517} priority className="absolute bottom-1.5 left-1/2 z-[1] w-28 -translate-x-1/2" />
                <Waves height={40} />
                <svg viewBox="0 0 390 24" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 -bottom-px z-[3] h-[18px] w-full">
                    <path d="M0 12 C65 0 130 0 195 12 S325 24 390 12 V24 H0Z" fill="var(--page)" />
                </svg>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{children}</p>
        </div>
    );
}

function formatWait(seconds: number) {
    return seconds >= 60 ? `${Math.floor(seconds / 60)}분 ${seconds % 60}초` : `${seconds}초`;
}

export default function LoginPage() {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [totp, setTotp] = useState("");
    const [deviceName, setDeviceName] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [fields, setFields] = useState<Record<string, string>>({});
    const [retryLeft, setRetryLeft] = useState(0);

    useEffect(() => {
        if (retryLeft <= 0) return;
        const timer = setTimeout(() => setRetryLeft((s) => s - 1), 1000);
        return () => clearTimeout(timer);
    }, [retryLeft]);

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (busy || retryLeft > 0) return;
        setBusy(true);
        setError("");
        setFields({});
        try {
            await login({ password, totp, deviceName: deviceName.trim() || undefined });
            router.replace("/");
        } catch (e) {
            setTotp("");
            if (!(e instanceof ApiError)) setError("서버에 연결할 수 없습니다.");
            else if (e.status === 429) setRetryLeft(e.retryAfterSeconds ?? 60);
            else if (e.status === 401) setError("비밀번호 또는 인증 코드가 올바르지 않습니다.");
            else if (e.status === 400 && Object.keys(e.fields).length > 0) setFields(e.fields);
            else setError(e.message);
        } finally {
            setBusy(false);
        }
    };

    const enterDemo = async () => {
        if (busy || retryLeft > 0) return;
        setBusy(true);
        setError("");
        try {
            await loginDemo();
            router.replace("/");
        } catch (e) {
            if (e instanceof ApiError && e.status === 429) setRetryLeft(e.retryAfterSeconds ?? 60);
            else setError(e instanceof ApiError ? e.message : "서버에 연결할 수 없습니다.");
        } finally {
            setBusy(false);
        }
    };

    // 데모 배포: 비밀번호·인증 코드 없이 가상 인물 계정으로 들어간다
    if (DEMO) {
        return (
            <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-8">
                <Hero title="수피 데모">
                    백엔드 개발자로 전환을 준비하는 가상 인물 &ldquo;김하늘&rdquo;의 AI 비서 수피를 직접 써 볼 수 있어요. 음성 통화와 채팅으로 기억, 목표, 루틴을 함께 관리해요.
                </Hero>
                <div className="mt-auto flex flex-col gap-3 pt-8">
                    {error && <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2.5 text-[13px] text-danger-fg">{error}</p>}
                    <button onClick={enterDemo} disabled={busy || retryLeft > 0} className={submitClass}>
                        {retryLeft > 0 ? `${formatWait(retryLeft)} 뒤에 다시 시도해 주세요` : busy ? "들어가는 중…" : "데모로 체험하기"}
                    </button>
                </div>
            </main>
        );
    }

    const alert = retryLeft > 0 ? `시도 횟수를 초과했습니다. ${formatWait(retryLeft)} 후 다시 시도하세요.` : error;

    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-8">
            <Hero title="다시 만나서 반가워요">비밀번호와 인증 앱의 코드를 입력하세요</Hero>
            <form onSubmit={submit} className="mt-8 flex flex-1 flex-col">
                <div className="flex flex-col gap-4 rounded-3xl bg-surface p-5">
                    <label className={labelClass}>
                        비밀번호
                        <input
                            type="password"
                            autoComplete="current-password"
                            required
                            maxLength={200}
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            aria-invalid={!!fields.password}
                            className={inputClass}
                        />
                        {fields.password && <span className={fieldError}>{fields.password}</span>}
                    </label>
                    <label className={labelClass}>
                        인증 코드 6자리
                        {/* 입력란은 하나(자동 채우기·붙여넣기 유지), 보이는 건 숫자별 6칸 */}
                        <span className="group relative grid grid-cols-6 gap-2">
                            {Array.from({ length: 6 }, (_, i) => (
                                <span
                                    key={i}
                                    aria-hidden="true"
                                    className={`flex h-13 items-center justify-center rounded-xl border bg-surface text-xl font-bold text-ink ${fields.totp ? "border-danger-fg" : i === Math.min(totp.length, 5) ? "border-line group-focus-within:border-2 group-focus-within:border-accent" : "border-line"}`}
                                >
                                    {totp[i]}
                                </span>
                            ))}
                            <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            required
                            pattern="\d{6}"
                            maxLength={6}
                            value={totp}
                            onChange={(e) => setTotp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            aria-invalid={!!fields.totp}
                            className="absolute inset-0 w-full bg-transparent text-transparent caret-transparent outline-none"
                        />
                        </span>
                        {fields.totp && <span className={fieldError}>{fields.totp}</span>}
                    </label>
                    <label className={labelClass}>
                        <span>
                            기기 이름 <span className="font-normal text-ink-3">선택 · 로그인한 기기 목록에 보여요</span>
                        </span>
                        <input
                            type="text"
                            autoComplete="off"
                            maxLength={100}
                            placeholder="예: 아이폰"
                            value={deviceName}
                            onChange={(e) => setDeviceName(e.target.value)}
                            aria-invalid={!!fields.deviceName}
                            className={inputClass}
                        />
                        {fields.deviceName && <span className={fieldError}>{fields.deviceName}</span>}
                    </label>
                    <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2.5 text-[13px] text-danger-fg empty:hidden">
                        {alert}
                    </p>
                </div>
                <div className="mt-auto pt-6">
                    <button type="submit" disabled={busy || retryLeft > 0} className={submitClass}>
                        {busy ? "확인 중…" : "로그인"}
                    </button>
                </div>
            </form>
        </main>
    );
}
