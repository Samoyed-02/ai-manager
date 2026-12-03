"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, login, loginDemo } from "@/lib/api";
import { DEMO } from "@/lib/demo";

const inputClass = "w-full rounded-lg border border-gray-300 bg-white p-3 text-sm outline-none";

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
            <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 p-6">
                <h1 className="text-2xl font-bold">수피 데모</h1>
                <p className="text-sm leading-relaxed text-gray-600">
                    백엔드 개발자로 전환을 준비하는 가상 인물 &ldquo;김하늘&rdquo;의 AI 비서 수피를 직접 써 볼 수 있어요. 음성 통화와 채팅으로 기억, 목표, 루틴을 함께 관리해요.
                </p>
                <button
                    onClick={enterDemo}
                    disabled={busy || retryLeft > 0}
                    className="h-14 rounded-full bg-[#5b3ff0] text-base font-bold text-white disabled:opacity-40"
                >
                    {retryLeft > 0 ? `${formatWait(retryLeft)} 뒤에 다시 시도해 주세요` : busy ? "들어가는 중…" : "데모로 체험하기"}
                </button>
                {error && <p className="text-sm text-red-600">{error}</p>}
            </main>
        );
    }

    return (
        <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center p-6">
            <h1 className="mb-6 text-2xl font-bold">로그인</h1>
            <form onSubmit={submit} className="space-y-4">
                <label className="block text-sm">
                    <span className="mb-1 block text-gray-600">비밀번호</span>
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
                    {fields.password && <span className="mt-1 block text-red-600">{fields.password}</span>}
                </label>
                <label className="block text-sm">
                    <span className="mb-1 block text-gray-600">인증 코드 (6자리)</span>
                    <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        pattern="\d{6}"
                        maxLength={6}
                        value={totp}
                        onChange={(e) => setTotp(e.target.value)}
                        aria-invalid={!!fields.totp}
                        className={inputClass}
                    />
                    {fields.totp && <span className="mt-1 block text-red-600">{fields.totp}</span>}
                </label>
                <label className="block text-sm">
                    <span className="mb-1 block text-gray-600">기기 이름 (선택)</span>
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
                    {fields.deviceName && <span className="mt-1 block text-red-600">{fields.deviceName}</span>}
                </label>
                <div role="alert" className="text-sm text-red-600">
                    {retryLeft > 0 ? `시도 횟수를 초과했습니다. ${formatWait(retryLeft)} 후 다시 시도하세요.` : error}
                </div>
                <button
                    type="submit"
                    disabled={busy || retryLeft > 0}
                    className="w-full rounded-lg bg-violet-600 py-3 font-bold text-white disabled:opacity-40"
                >
                    {busy ? "확인 중…" : "로그인"}
                </button>
            </form>
        </main>
    );
}
