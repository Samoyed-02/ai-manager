// 통화 연결 설정. 토큰 발급(app/api/live-token)이 이 값으로 토큰을 묶으므로 통화 화면과 반드시 같아야 한다
import { type LiveConnectConfig, Modality } from "@google/genai";

export const LIVE_MODEL = "gemini-3.8-live";

// systemInstruction·tools는 사용자마다 달라 묶지 않고 통화 화면이 덧붙인다
export const LIVE_CONFIG: LiveConnectConfig = {
    responseModalities: [Modality.AUDIO],
    speechConfig: { languageCode: "ko-KR", voiceConfig: { prebuiltVoiceConfig: { voiceName: "Leda" } } },
    inputAudioTranscription: { languageCodes: ["ko-KR"] },
    outputAudioTranscription: {},
    // 잘못 알아듣고 열렸을 때 주변 대화에는 답하지 않게
    proactivity: { proactiveAudio: true },
    contextWindowCompression: { slidingWindow: {} },
};
