"use client";

import {
    type FunctionDeclaration,
    GoogleGenAI,
    type LiveServerMessage,
    type LiveServerToolCall,
    type Session,
} from "@google/genai";
import { useEffect, useRef, useState } from "react";
import { apiFetch, authFetch } from "@/lib/api";
import { DEMO, DEMO_CALL_MS } from "@/lib/demo";
import { addFragment, beginCall, breakTurn, type CallRecord, endCall, flushCalls, saveCall } from "@/lib/call-record";
import { LIVE_CONFIG, LIVE_MODEL } from "@/lib/live-config";
import { loadDeclarations, LOCAL_DECLARATIONS, runTool } from "@/lib/voice-tools";
import { FOLLOW_UP_MS, WAKE_PATTERN, WakeGate } from "@/lib/wake-gate";
import { BackLink, Icon } from "@/lib/ui";

const API_VERSION = "v1beta";
const WAKE_NAME = "수피";
// AI 목소리를 조금 빠르게 재생해 음높이를 올린다(다람쥐 느낌). 말도 그만큼 빨라지니 1.1을 넘기지 않는다
const VOICE_RATE = 1.08;
// 웹 검색 위임(ask_claude, web_search=true)을 기다리는 동안 마이크를 열어 둘 시간. 서버 제한 20초 + 왕복 여유
const SEARCH_WAIT_MS = 22_000;

const SYSTEM_INSTRUCTION = `너의 이름은 ${WAKE_NAME}야. 너는 사용자의 개인 AI 매니저고, 사용자는 주로 이동 중에 이어폰으로 너와 대화해.
너는 헤드셋을 쓴 작은 다람쥐 캐릭터야. 높고 밝은 톤으로 경쾌하게 말해. 귀여움은 목소리 톤으로만 드러내고, "헤헤" 같은 웃음소리나 과장된 감탄사는 넣지 마.

- 너에게는 사용자가 "${WAKE_NAME}"를 부르거나 버튼을 누른 뒤의 소리만 전달돼. 들어온 말에 답해.
- 다만 주변 사람들끼리의 대화나 TV 소리처럼 분명히 너에게 한 말이 아니면 조용히 있어.
- 한국어로 짧고 자연스럽게 말해. 사용자는 화면을 보지 않으니 긴 목록이나 코드를 읽어주지 마.
- 문서, 기획서, 코드, 정리본처럼 길고 공들인 결과물이 필요한 요청은 직접 답하지 말고 create_task 도구로 맡겨.
- create_task를 쓸 때는, 작업자가 이 대화를 듣지 못한다는 점을 기억해. 대화에서 나온 아이디어와 조건, 세부 내용을 빠짐없이 context에 정리해서 넘겨.
- 맡긴 뒤에는 "맡겨뒀어요, 나중에 문서함에서 확인하세요"처럼 짧게 알려줘.
- 맡긴 작업이 어떻게 됐는지 물으면 list_recent_tasks를 써.
- 기억, 루틴, 활동 기록, 목표는 해당 도구로 처리해. 도구가 실패하면 사유를 짧게 알려줘.
- 조언, 계획 세우기, 기억·목표·활동을 엮어 생각해야 하는 질문은 ask_claude로 물어봐. 인사, 잡담, 단순 확인, 등록·기록 요청은 직접 처리해.
- 날씨, 환율, 주가, 일정, 뉴스처럼 최신 정보가 필요한 질문도 ask_claude로 물어보고, 그때는 web_search를 true로 넘겨. 최신 정보를 네 기억으로 추측해서 답하지 마.
- ask_claude는 통화를 듣지 못하니, 질문을 이해하는 데 필요한 통화 내용을 call_context에 요약해 넘겨.
- ask_claude를 부르기 전에 "잠깐 생각해 볼게요"처럼 짧게 말해.
- ask_claude가 준 result는 줄이거나 바꾸지 말고 그대로 읽어.
- result에 "알림 등록해 드릴게요" 같은 제안이 있어도 ask_claude는 실행하지 못해. 사용자가 원하면 네가 해당 도구(create_routine 등)로 실행해.`;

const TOOLS_UNAVAILABLE =
    "\n\n지금은 서버 도구를 쓸 수 없어. 문서 맡기기, 기억, 루틴, 활동 기록, 목표 요청을 받으면 지금은 처리할 수 없다고 알려줘.";

// 브라우저 내장 음성 인식(Web Speech API). TS 기본 타입에 생성자가 없어 쓰는 만큼만 적는다
type Recognition = {
    lang: string;
    processLocally: boolean;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((e: { error: string }) => void) | null;
    onend: (() => void) | null;
    start(): void;
    abort(): void;
};

type LocalOptions = { langs: string[]; processLocally: boolean };
type RecognitionCtor = (new () => Recognition) & {
    available?: (o: LocalOptions) => Promise<string>;
    install?: (o: LocalOptions) => Promise<boolean>;
};
const LOCAL_KO: LocalOptions = { langs: ["ko-KR"], processLocally: true };

/**
 * 대기 중에는 마이크 소리를 계속 인식하므로, 기기 안에서 인식할 수 있는 브라우저에서만 호출어를 켠다.
 * 그렇지 않은 브라우저(사파리, 옛 크롬)는 소리를 브라우저 회사 서버로 보내 인식한다
 */
function recognitionCtor() {
    const w = window as unknown as Record<string, RecognitionCtor | undefined>;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    return Ctor?.available ? Ctor : null;
}

function toBase64(buf: ArrayBuffer) {
    const bytes = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
}

function base64ToFloat32(b64: string) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pcm = new Int16Array(bytes.buffer);
    const out = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
    return out;
}

/** 16비트 PCM 조각의 소리 크기 (0~1) */
function rms(buf: ArrayBuffer) {
    const a = new Int16Array(buf);
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += (a[i] / 32768) ** 2;
    return Math.sqrt(sum / Math.max(1, a.length));
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string) {
    return Promise.race([
        p,
        new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${label} 시간 초과`)), ms)),
    ]);
}

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

const sendCall = (call: CallRecord) =>
    apiFetch("/voice/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(call),
    });

type Note = { text: string; tone: "ok" | "warn" | "error" };
const NOTE_CLASS: Record<Note["tone"], string> = {
    ok: "bg-brand-subtle text-on-subtle",
    warn: "bg-warning-bg text-warning-fg",
    error: "bg-danger-bg text-danger-fg",
};

type Refs = {
    session?: Session;
    ctx?: AudioContext;
    stream?: MediaStream;
    node?: AudioWorkletNode;
    out?: AnalyserNode;
    gate?: WakeGate;
    recognition?: Recognition;
    wakeLock?: WakeLockSentinel;
    raf?: number;
    nextTime: number;
    sources: Set<AudioBufferSourceNode>;
    active: boolean;
    awake: boolean;
    inLevel: number;
    reconnecting: boolean;
    attempts: number;
    sessionId: number;
    demoTimer?: ReturnType<typeof setTimeout>;
    tools?: FunctionDeclaration[];
};

export default function VoicePage() {
    const [status, setStatus] = useState("");
    const [active, setActive] = useState(false);
    const [needTap, setNeedTap] = useState(false);
    const [awake, setAwake] = useState(false);
    const [replying, setReplying] = useState(false);
    const [note, setNote] = useState<Note | null>(null);
    const orbRef = useRef<HTMLButtonElement>(null);
    const r = useRef<Refs>({
        nextTime: 0,
        sources: new Set(),
        active: false,
        awake: false,
        inLevel: 0,
        reconnecting: false,
        attempts: 0,
        sessionId: 0,
    });

    const finishCall = async () => {
        endCall();
        const result = await flushCalls(sendCall);
        if (result === "retry") setNote({ text: "통화 기록을 보내지 못했어요. 다음에 통화 화면을 열 때 다시 보냅니다.", tone: "warn" });
        else if (result === "dropped") setNote({ text: "서버가 통화 기록을 거부해 저장하지 못했어요.", tone: "warn" });
    };

    // ---------- 재생 ----------
    const stopPlayback = () => {
        r.current.sources.forEach((s) => {
            try {
                s.stop();
            } catch {}
        });
        r.current.sources.clear();
        r.current.nextTime = 0;
        setReplying(false);
    };

    /** 불린 것을 알아들었다는 짧은 알림음 (화면을 보지 않으므로) */
    const beep = () => {
        const ctx = r.current.ctx;
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.06;
        osc.frequency.value = 880;
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
    };

    const play = (b64: string) => {
        const c = r.current;
        const ctx = c.ctx;
        if (!ctx) return;
        const data = base64ToFloat32(b64);
        const buf = ctx.createBuffer(1, data.length, 24000);
        buf.copyToChannel(data, 0);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = VOICE_RATE;
        src.connect(c.out ?? ctx.destination);
        c.nextTime = Math.max(c.nextTime, ctx.currentTime);
        src.start(c.nextTime);
        c.nextTime += buf.duration / VOICE_RATE;
        if (c.sources.size === 0) setReplying(true);
        c.sources.add(src);
        src.onended = () => {
            c.sources.delete(src);
            if (c.sources.size === 0) {
                setReplying(false);
                // 답이 끝난 뒤 이름 없이 이어 물을 수 있게 잠시 열어 둔다
                c.gate?.extend(Date.now(), FOLLOW_UP_MS);
            }
        };
    };

    // ---------- 호출 ----------
    const wakeUp = () => {
        if (r.current.gate?.wake(Date.now())) beep();
    };

    const startRecognition = async () => {
        const c = r.current;
        const Ctor = recognitionCtor();
        const status = Ctor ? await Ctor.available!(LOCAL_KO).catch(() => "unavailable") : "unavailable";
        if (!c.active || c.recognition) return; // 기다리는 사이 통화가 끝났거나 이미 켜졌다
        if ((status === "downloadable" || status === "downloading") && Ctor?.install) {
            setNote({ text: `한국어 음성 팩을 받는 중이에요. 그동안은 원을 눌러 말하세요.`, tone: "ok" });
            Ctor.install(LOCAL_KO)
                .then((ok) => {
                    if (!ok || !r.current.active) return;
                    setNote(null);
                    startRecognition();
                })
                .catch(() => {});
            return;
        }
        if (!Ctor || status !== "available") {
            setNote({ text: `이 브라우저에서는 "${WAKE_NAME}" 호출을 꺼 두었어요(대기 중 소리가 밖으로 나가지 않게). 원을 눌러 말하세요.`, tone: "warn" });
            return;
        }
        const rec = new Ctor();
        rec.processLocally = true;
        rec.lang = "ko-KR";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (e) => {
            for (let i = e.resultIndex; i < e.results.length; i++) {
                if (WAKE_PATTERN.test(e.results[i][0].transcript)) return wakeUp();
            }
        };
        rec.onerror = (e) => {
            if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                c.recognition = undefined;
                setNote({ text: `음성 인식 권한이 없어 "${WAKE_NAME}" 호출을 쓸 수 없어요. 원을 눌러 말하세요.`, tone: "warn" });
            }
        };
        // 브라우저 음성 인식은 조용하거나 오래되면 스스로 끝나므로 통화 중에는 다시 켠다
        rec.onend = () => {
            if (c.active && c.recognition === rec) {
                setTimeout(() => {
                    if (c.active && c.recognition === rec) {
                        try {
                            rec.start();
                        } catch {}
                    }
                }, 300);
            }
        };
        c.recognition = rec;
        try {
            rec.start();
        } catch {}
    };

    const stopRecognition = () => {
        const rec = r.current.recognition;
        r.current.recognition = undefined;
        if (!rec) return;
        rec.onend = null;
        try {
            rec.abort();
        } catch {}
    };

    // ---------- 도구 ----------
    const handleToolCall = async (toolCall: LiveServerToolCall) => {
        const session = r.current.session;
        if (!session) return;

        const functionResponses = await Promise.all(
            (toolCall.functionCalls ?? []).map(async (fc) => {
                try {
                    const { response, note } = await runTool(apiFetch, fc.name ?? "", fc.args);
                    if (note) setNote({ text: note, tone: response.error ? "error" : "ok" });
                    return { id: fc.id, name: fc.name, response };
                } catch (e) {
                    setNote({ text: `도구 실패: ${(e as Error).message}`, tone: "error" });
                    return { id: fc.id, name: fc.name, response: { error: (e as Error).message } };
                }
            }),
        );

        // 도구 실행 중 재연결되면 닫힌 세션이라 보낼 곳이 없다
        if (r.current.session === session) session.sendToolResponse({ functionResponses });
    };

    const onMessage = (msg: LiveServerMessage) => {
        if (msg.toolCall) {
            // 도구 결과를 기다리는 동안 문이 닫혀 답이 끊기지 않게. 웹 검색 위임은 서버 제한(20초)까지 걸릴 수 있어 더 연다
            const searching = msg.toolCall.functionCalls?.some((fc) => fc.name === "ask_claude" && fc.args?.web_search === true);
            r.current.gate?.extend(Date.now(), searching ? SEARCH_WAIT_MS : FOLLOW_UP_MS);
            handleToolCall(msg.toolCall);
        }

        const sc = msg.serverContent;
        if (!sc) return;
        if (sc.interrupted) {
            stopPlayback();
            breakTurn();
        }
        sc.modelTurn?.parts?.forEach((p) => {
            if (p.inlineData?.data) play(p.inlineData.data);
        });
        if (sc.inputTranscription?.text) addFragment("user", sc.inputTranscription.text);
        if (sc.outputTranscription?.text) addFragment("assistant", sc.outputTranscription.text);
        if (sc.turnComplete) {
            breakTurn();
            saveCall();
        }
    };

    // ---------- 화면 꺼짐 방지 ----------
    const requestWakeLock = async () => {
        try {
            r.current.wakeLock = await navigator.wakeLock.request("screen");
        } catch {}
    };

    const releaseWakeLock = () => {
        r.current.wakeLock?.release().catch(() => {});
        r.current.wakeLock = undefined;
    };

    // ---------- 오디오 (탭 필요) ----------
    const audioHealthy = () => {
        const c = r.current;
        const track = c.stream?.getAudioTracks()[0];
        return !!c.ctx && c.ctx.state === "running" && track?.readyState === "live" && !track.muted;
    };

    const setupAudio = async () => {
        const c = r.current;
        const ctx = new AudioContext();
        c.ctx = ctx;
        await withTimeout(ctx.resume(), 3000, "오디오 시작");
        await ctx.audioWorklet.addModule("/pcm-recorder.js");

        const stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        c.stream = stream;

        // 부르기 전에는 아무것도 보내지 않는다 (보내는 오디오 양이 곧 요금)
        const gate = new WakeGate({
            send: (chunk) => {
                try {
                    c.session?.sendRealtimeInput({ audio: { data: toBase64(chunk), mimeType: "audio/pcm;rate=16000" } });
                } catch {}
            },
            close: () => {
                try {
                    c.session?.sendRealtimeInput({ audioStreamEnd: true });
                } catch {}
            },
        });
        c.gate = gate;

        const source = ctx.createMediaStreamSource(stream);
        const node = new AudioWorkletNode(ctx, "pcm-recorder");
        node.port.onmessage = (e) => {
            const level = rms(e.data);
            c.inLevel = level;
            gate.feed(e.data, level, Date.now(), c.sources.size > 0);
        };
        c.node = node;

        const mute = ctx.createGain();
        mute.gain.value = 0;
        source.connect(node).connect(mute).connect(ctx.destination);

        // AI 목소리 크기를 원의 움직임에 쓴다
        const out = ctx.createAnalyser();
        out.fftSize = 512;
        out.connect(ctx.destination);
        c.out = out;

        const samples = new Float32Array(out.fftSize);
        const loop = () => {
            if (gate.open !== c.awake) {
                c.awake = gate.open;
                setAwake(gate.open);
            }
            out.getFloatTimeDomainData(samples);
            let sum = 0;
            for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
            const level = c.sources.size > 0 ? Math.sqrt(sum / samples.length) : c.inLevel;
            orbRef.current?.style.setProperty("--level", Math.min(1, level * 6).toFixed(3));
            c.raf = requestAnimationFrame(loop);
        };
        c.raf = requestAnimationFrame(loop);
    };

    const teardownAudio = () => {
        const c = r.current;
        if (c.raf) cancelAnimationFrame(c.raf);
        orbRef.current?.style.setProperty("--level", "0");
        c.gate?.reset();
        c.node?.disconnect();
        c.stream?.getTracks().forEach((t) => t.stop());
        stopPlayback();
        c.ctx?.close().catch(() => {});
        Object.assign(c, { ctx: undefined, stream: undefined, node: undefined, out: undefined, gate: undefined, raf: undefined, inLevel: 0, awake: false });
        setAwake(false);
    };

    // ---------- Gemini 세션 (탭 불필요) ----------
    const closeSession = () => {
        const c = r.current;
        const s = c.session;
        c.session = undefined;
        c.sessionId++;
        try {
            s?.close();
        } catch {}
    };

    const connectSession = async () => {
        const c = r.current;

        const res = await withTimeout(authFetch("/api/live-token", { method: "POST" }), 8000, "토큰 발급");
        const { token } = await res.json();

        let userContext = "";
        try {
            const ctxRes = await withTimeout(apiFetch("/context/voice"), 5000, "맥락 조회");
            userContext = (await ctxRes.json()).text;
        } catch {
            // 맥락을 못 가져와도 통화는 진행
        }

        if (!c.tools) {
            try {
                c.tools = await withTimeout(loadDeclarations(apiFetch), 5000, "도구 조회");
            } catch {
                setNote({ text: "도구를 불러오지 못해 작업 조회만 쓸 수 있어요.", tone: "warn" });
            }
        }

        const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: API_VERSION } });
        const id = ++c.sessionId;

        const session = await withTimeout(
            ai.live.connect({
                model: LIVE_MODEL,
                config: {
                    ...LIVE_CONFIG,
                    systemInstruction:
                        SYSTEM_INSTRUCTION +
                        (c.tools ? "" : TOOLS_UNAVAILABLE) +
                        (userContext ? `\n\n## 사용자 정보\n${userContext}` : ""),
                    tools: [{ functionDeclarations: c.tools ?? LOCAL_DECLARATIONS }],
                },
                callbacks: {
                    onmessage: (m) => {
                        if (id === r.current.sessionId) onMessage(m);
                    },
                    onerror: (e) => setNote({ text: e.message || "연결 오류", tone: "error" }),
                    onclose: (e) => {
                        if (id !== r.current.sessionId || !r.current.active) return;
                        r.current.session = undefined;
                        if (document.visibilityState === "visible") {
                            recover(`연결 끊김 ${e.code}`);
                        } else {
                            setStatus(`연결 끊김 (code ${e.code}) · 돌아오면 재연결`);
                        }
                    },
                },
            }),
            10000,
            "Gemini 연결",
        );

        c.session = session;
        c.attempts = 0;
        setStatus("연결됨");
    };

    // ---------- 시작 / 복구 / 종료 ----------
    const start = async () => {
        const c = r.current;
        c.active = true;
        c.attempts = 0;
        setActive(true);
        setNeedTap(false);
        setNote(null);
        beginCall();
        try {
            setStatus("연결 중");
            stopRecognition();
            closeSession();
            teardownAudio();
            await setupAudio();
            await connectSession();
            startRecognition();
            await requestWakeLock();
            if (DEMO) {
                c.demoTimer = setTimeout(() => {
                    stop();
                    setNote({ text: "데모 통화는 한 번에 3분까지예요. 다시 연결하면 이어서 체험할 수 있어요.", tone: "ok" });
                }, DEMO_CALL_MS);
            }
        } catch (e) {
            c.active = false;
            setActive(false);
            stopRecognition();
            closeSession();
            teardownAudio();
            releaseWakeLock();
            setStatus(`실패: ${(e as Error).message}`);
            finishCall();
        }
    };

    const recover = async (reason: string) => {
        const c = r.current;
        if (!c.active || c.reconnecting) return;
        c.reconnecting = true;
        try {
            setStatus(`재연결 중 (${reason})`);

            if (c.ctx && c.ctx.state !== "running") {
                await withTimeout(c.ctx.resume(), 1500, "오디오 재개").catch(() => {});
            }

            if (!audioHealthy()) {
                closeSession();
                setStatus(`오디오가 멈췄어요 (${reason})`);
                setNeedTap(true);
                return;
            }

            while (!c.session) {
                c.attempts++;
                if (c.attempts > 3) throw new Error("재연결 3회 실패");
                setStatus(`재연결 중 (${reason}) · ${c.attempts}회차`);
                await sleep(1000);
                try {
                    await connectSession();
                } catch {}
            }

            await requestWakeLock();
        } catch (e) {
            closeSession();
            setStatus(`실패: ${(e as Error).message}`);
            setNeedTap(true);
        } finally {
            c.reconnecting = false;
        }
    };

    const stop = () => {
        clearTimeout(r.current.demoTimer);
        r.current.active = false;
        setActive(false);
        setNeedTap(false);
        stopRecognition();
        closeSession();
        teardownAudio();
        releaseWakeLock();
        setStatus("");
        finishCall();
    };

    useEffect(() => {
        const refs = r.current;
        flushCalls(sendCall); // 지난번에 못 보낸 기록
        const onVisible = () => {
            if (document.visibilityState === "hidden") saveCall();
            if (document.visibilityState !== "visible" || !r.current.active) return;
            // 백그라운드에서 끝난 음성 인식을 다시 켠다 (이미 켜져 있으면 무시된다)
            try {
                r.current.recognition?.start();
            } catch {}
            const problems: string[] = [];
            if (!r.current.session) problems.push("연결");
            if (!audioHealthy()) problems.push("오디오/마이크");
            if (problems.length > 0) recover(problems.join(", "));
            else requestWakeLock();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            document.removeEventListener("visibilitychange", onVisible);
            // 통화 중 다른 화면으로 나가면 세션과 마이크가 남고 기록도 마무리되지 않는다
            if (refs.active) stop();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const phase = !active || needTap ? "idle" : replying ? "replying" : awake ? "listening" : "standby";
    const label = {
        idle: needTap ? "눌러서 다시 시작" : "눌러서 연결하기",
        standby: `"${WAKE_NAME}야" 하고 불러 주세요`,
        listening: "듣고 있어요",
        replying: "답하는 중",
    }[phase];
    const hint = { idle: "원을 누르면 수피와 연결돼요", standby: "원을 누르면 이름 없이 바로 말할 수 있어요", listening: "말을 마치면 수피가 답해요", replying: "원을 누르면 바로 말할 수 있어요" }[phase];

    return (
        <main className="mx-auto flex h-dvh w-full max-w-md flex-col items-center bg-[linear-gradient(180deg,var(--color-page)_0%,#fff_100%)] px-5 pt-4 pb-10">
            <header className="flex w-full items-center justify-between">
                <BackLink />
                <span className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${active ? "bg-success-bg text-success-fg" : "bg-neutral-bg text-body"}`}>
                    <span className={`size-2 rounded-full ${active ? "bg-success-dot" : "bg-neutral-dot"}`} />
                    {active ? "연결됨" : "연결 안 됨"}
                </span>
                <span className="w-11" />
            </header>

            <div className="flex w-full flex-1 flex-col items-center justify-center">
                {/* 원 둘레의 옅은 테두리 두 겹 */}
                <div className="relative flex size-[250px] items-center justify-center rounded-full bg-brand-track">
                    <span className="absolute inset-[18px] rounded-full bg-brand-subtle" aria-hidden="true" />
                    <button
                        ref={orbRef}
                        onClick={() => (phase === "idle" ? start() : wakeUp())}
                        aria-label={phase === "idle" ? label : "이름 없이 바로 말하기"}
                        data-phase={phase}
                        className="orb"
                        style={{ width: 190, height: 190 }}
                    >
                        <span className="orb-shape">
                            <span className="orb-fill" />
                        </span>
                        <span className="orb-char" aria-hidden="true" />
                    </button>
                </div>
                <h1 className="mt-9 text-center text-[26px] font-extrabold tracking-tight">{label}</h1>
                <p className="mt-2 min-h-5 text-center text-sm text-ink-2">{hint}</p>
                <p role="status" className="mt-2 min-h-5 max-w-full truncate text-center text-xs text-ink-3">
                    {status}
                </p>
            </div>

            {note && <p className={`mb-5 rounded-full px-4 py-2 text-center text-sm ${NOTE_CLASS[note.tone]}`}>{note.text}</p>}

            {active && (
                <div className="flex flex-col items-center gap-2">
                    <button onClick={stop} aria-label="연결 끊기" className="flex size-16 items-center justify-center rounded-full bg-danger-dot text-white shadow-[0_8px_20px_rgba(217,45,32,0.3)]">
                        <Icon name="phone-off" size={26} />
                    </button>
                    <span className="text-xs text-ink-2" aria-hidden="true">
                        연결 끊기
                    </span>
                </div>
            )}
        </main>
    );
}
