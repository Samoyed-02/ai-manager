"use client";

import { useState } from "react";
import { apiFetch, logout, splitErrors } from "@/lib/api";
import { confirmDelete, dangerButton, ErrorText, formatWhen, Icon, type IconName, neutralButton, Page, SectionLabel, useList } from "@/lib/ui";

type Session = { id: string; deviceName: string; createdAt: string; lastUsedAt: string; expiresAt: string; current: boolean };

/** 기기 이름으로 아이콘을 고른다 (서버는 기기 종류를 따로 주지 않는다) */
const deviceIcon = (name: string): IconName => (/맥|mac|pc|노트북|데스크톱|windows|윈도/i.test(name) ? "monitor" : "smartphone");

export default function DevicesPage() {
    const sessions = useList<Session>("/auth/sessions");
    const [error, setError] = useState("");

    const run = async (action: () => Promise<unknown>) => {
        setError("");
        try {
            await action();
            sessions.reload();
        } catch (e) {
            setError(splitErrors(e, []).form);
        }
    };

    const revoke = (s: Session) => run(() => confirmDelete(`/auth/sessions/${s.id}`, `"${s.deviceName}" 기기를 로그아웃할까요?`));

    const revokeOthers = () =>
        run(async () => {
            if (!window.confirm("이 기기를 뺀 모든 기기를 로그아웃할까요?")) return;
            await apiFetch("/auth/sessions", { method: "DELETE" });
        });

    const current = sessions.items?.find((s) => s.current);
    const others = sessions.items?.filter((s) => !s.current) ?? [];

    return (
        <Page title="로그인한 기기">
            <ErrorText>{error || sessions.error}</ErrorText>
            {current && (
                <>
                    <SectionLabel>이 기기</SectionLabel>
                    <section className="flex flex-col gap-3 rounded-[18px] bg-surface p-4">
                        <div className="flex items-center gap-3">
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-brand-subtle text-accent">
                                <Icon name={deviceIcon(current.deviceName)} size={22} />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-base font-bold">{current.deviceName}</p>
                                <p className="mt-0.5 text-xs font-medium text-success-fg">지금 사용 중</p>
                            </div>
                            <button onClick={() => window.confirm("이 기기에서 로그아웃할까요?") && logout()} className={neutralButton}>
                                로그아웃
                            </button>
                        </div>
                        <p className="text-xs text-ink-2">
                            로그인 {formatWhen(current.createdAt, false)} · 만료 {formatWhen(current.expiresAt, false)}
                        </p>
                    </section>
                </>
            )}

            {others.length > 0 && (
                <>
                    <SectionLabel>다른 기기 {others.length}</SectionLabel>
                    <ul className="overflow-hidden rounded-[18px] bg-surface">
                        {others.map((s) => (
                            <li key={s.id} className="flex items-center gap-3 border-b border-divider px-4 py-3.5 last:border-b-0">
                                <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-muted-bg text-body">
                                    <Icon name={deviceIcon(s.deviceName)} size={22} />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[15px] font-bold">{s.deviceName}</p>
                                    <p className="mt-0.5 text-xs text-ink-2">마지막 사용 {formatWhen(s.lastUsedAt)}</p>
                                </div>
                                <button onClick={() => revoke(s)} className={dangerButton}>
                                    끊기
                                </button>
                            </li>
                        ))}
                    </ul>
                    <button onClick={revokeOthers} className="mt-auto h-13 rounded-full border border-danger-fg bg-surface text-[15px] font-bold text-danger-fg">
                        다른 기기 모두 로그아웃
                    </button>
                </>
            )}
        </Page>
    );
}
