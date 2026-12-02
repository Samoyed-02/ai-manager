# AI Manager (웹)

![수피(SOOPI) 캐릭터](design/soopi-characters.jpg)

채팅과 음성 통화를 오가도 같은 기억과 도구를 쓰는 개인 AI 비서 **수피(SOOPI)** 의 웹 앱(PWA)입니다.
서버(Kotlin, Spring Boot, Claude API)는 비공개 저장소에 있습니다.

## 주요 기능

- **호출어 음성 통화:** "수피"라고 부르면 듣기 시작합니다. 호출어는 브라우저 음성 인식(Web Speech API)을 기기 안에서만 처리하도록 강제하고(`processLocally`), 부른 뒤에만 Gemini Live로 소리를 보내 음성 API 과금을 줄입니다. 이름을 부르기 직전 2.5초는 버퍼에 담아 두었다가 함께 보내 첫마디가 잘리지 않습니다. 원을 눌러 바로 말할 수도 있습니다.
- **한국어 음성:** 답하는 목소리(Leda)와 받아쓰기 언어를 `ko-KR`로 고정합니다.
- **움직이는 캐릭터:** 통화 화면의 그라데이션 원 안에서 수피가 대기·듣기·답하기 상태와 목소리 크기에 맞춰 움직입니다.
- **통화 기록 유실 방지:** 통화 대화는 로컬 대기열에 먼저 저장하고 서버로 보냅니다. 네트워크가 끊기면 다음 접속 때 보낸 위치부터 이어서 보냅니다.
- **채팅·음성 도구 공유:** 서버의 도구 목록(`GET /tools`)을 음성 모델에 등록하고, 음성에서 부른 도구를 서버(`POST /tools/{name}`)로 전달합니다.
- **채팅:** SSE 스트리밍 답변, 서버가 실행한 작업 표시, 문서 작업 카드
- **관리 화면:** 기기(로그인 세션), 기억, 알림, 루틴, 활동, 목표, 주간 회고
- **로그인:** 비밀번호 + TOTP 2단계 인증. 시도 제한(429)에 걸리면 남은 시간을 보여 줍니다.

## 개인정보 보호

마이크가 통화 내내 켜져 있으므로, 어떤 소리와 글이 어디로 나가는지를 좁혀 둡니다.

| 대상 | 보내는 것 | 보호 |
|---|---|---|
| 브라우저 음성 인식 | 없음 | 기기 안 인식을 쓸 수 없는 브라우저에서는 호출어를 끄고 원을 눌러 말하게 함 |
| Gemini Live | "수피" 호출 뒤의 음성, 사용자 정보, 도구 결과 | 호출 전 소리는 보내지 않음. 사용자 정보와 도구 결과는 서버가 전화·이메일·카드·계좌·주민번호·키·비밀번호를 `[가림]`으로 바꿔 내려줌. 일회용 토큰만 발급하고, 토큰을 정해진 모델·설정(`lib/live-config.ts`)에 묶음 |
| 내 서버 | AI가 답한 발화의 받아쓰기 | 이메일·주민번호·카드·전화·계좌번호를 가린 뒤 전송하고, 서버가 저장 전에 한 번 더 가림. 주변 대화는 기록하지 않음 |
| 기기(localStorage) | 아직 못 보낸 통화 기록 | 가린 상태로만 저장. 7일이 지나거나 로그아웃하면 지움 |

- 브라우저는 Gemini API 키를 받지 않습니다. `app/api/live-token`이 서버 세션을 확인한 뒤 토큰을 발급합니다.
- `next.config.ts`가 CSP와 보안 헤더를 붙입니다. 통신은 내 API 서버와 Gemini만 허용하고, 다른 사이트에 끼워 넣기를 막고, 마이크는 이 사이트에서만 쓰게 합니다.

## 구조

```
브라우저 ──Bearer──▶ ai-manager-server (채팅 SSE, 기록, 도구)
   │
   ├─▶ /api/live-token (Next.js 서버) ──세션 확인──▶ ai-manager-server
   │        └─ Gemini 일회용 토큰 발급
   └─▶ Gemini Live (음성, "수피" 호출 뒤에만 소리 전송, 토큰은 정해진 설정에 묶임)
```

| 위치 | 내용 |
|---|---|
| `app/voice` | 통화 화면. 호출어 감지, 오디오 스트리밍, 소리 크기에 반응하는 원과 캐릭터 |
| `app/api/live-token` | 서버 세션 확인 뒤 Gemini 일회용 토큰 발급 |
| `lib/live-config.ts` | 통화 모델·음성·언어 설정. 통화 화면과 토큰 발급이 함께 씀 |
| `lib/wake-gate.ts` | 호출 전후로 소리를 보낼지 정하는 문(직전 버퍼, 후속 질문 대기) |
| `lib/call-record.ts` | 통화 기록 대기열, 개인정보 가리기, 나눠 보내기, 재시도 |
| `lib/voice-tools.ts` | 음성 도구 선언과 서버 중계 |
| `lib/api.ts` | 인증, 오류 처리, SSE 파서 |
| `public/pcm-recorder.js` | AudioWorklet. 16kHz PCM을 100ms 단위로 자름 |
| `public/soopi.png` | 통화 화면의 캐릭터(배경 제거). 원본 그림은 `design/` |

## 기술 스택

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Gemini Live API (`@google/genai`), Web Audio API, Web Speech API, Vercel

## 실행

```bash
cp .env.example .env.local   # 서버 주소와 Gemini API 키를 채운다
npm install
npm run dev                  # http://localhost:3000
npm test                     # 단위 테스트 (node:test)
```

호출어 감지는 기기 안 음성 인식을 지원하는 Chrome에서 동작합니다. 처음 쓸 때 한국어 음성 팩을 내려받으며, 그동안과 Safari처럼 지원하지 않는 브라우저에서는 원을 눌러 말합니다.
