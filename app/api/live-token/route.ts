import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { DEMO, DEMO_CALL_MS } from "@/lib/demo";
import { LIVE_CONFIG, LIVE_MODEL } from "@/lib/live-config";

// Gemini 키를 쓰는 곳이라 백엔드 세션이 유효할 때만 발급한다
async function sessionStatus(authorization: string) {
    try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/sessions`, {
            headers: { Authorization: authorization },
            signal: AbortSignal.timeout(5000),
        });
        return res.status;
    } catch {
        return 502;
    }
}

export async function POST(req: Request) {
    const authorization = req.headers.get("authorization");
    if (!authorization) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const status = await sessionStatus(authorization);
    if (status === 401) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    if (status !== 200) return NextResponse.json({ error: "auth_unavailable" }, { status: 502 });

    // 데모: 통화 1회를 서버 사용량에서 먼저 차감한다. 다 썼으면 429를 그대로 돌려준다
    if (DEMO) {
        const quota = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo/voice-quota`, {
            method: "POST",
            headers: { Authorization: authorization },
            signal: AbortSignal.timeout(5000),
        }).catch(() => null);
        if (quota?.status === 429) return NextResponse.json(await quota.json().catch(() => ({ error: "demo_quota" })), { status: 429 });
        if (!quota?.ok) return NextResponse.json({ error: "quota_unavailable" }, { status: 502 });
    }

    const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const now = Date.now();
    const token = await client.authTokens.create({
        config: {
            uses: 1,
            // 데모는 3분 통화가 끝나면 토큰도 곧 쓸 수 없게 한다
            expireTime: new Date(now + (DEMO ? DEMO_CALL_MS + 60 * 1000 : 30 * 60 * 1000)).toISOString(),
            newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
            // 토큰이 새도 다른 모델·설정으로 못 쓰게 묶는다. []: 여기 적은 값만 잠그고 systemInstruction·tools는 통화 화면이 정한다
            liveConnectConstraints: { model: LIVE_MODEL, config: LIVE_CONFIG },
            lockAdditionalFields: [],
            httpOptions: { apiVersion: "v1alpha" },
        },
    });

    return NextResponse.json({ token: token.name });
}
