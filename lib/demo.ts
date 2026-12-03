// 공개 데모 배포(Vercel 데모 프로젝트)에서만 NEXT_PUBLIC_DEMO=1로 켠다. 운영에서는 모두 꺼진다
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
// 데모 통화 한 번의 길이. 횟수 제한은 서버(POST /demo/voice-quota)가 한다
export const DEMO_CALL_MS = 3 * 60 * 1000;
