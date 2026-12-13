/* 휴대폰 알림 화면 상태. 브라우저·서버 없이 시험할 수 있게 따로 둔다 */

export type PushView =
    | "install" // 아이폰 사파리 안: 홈 화면에 추가해야 알림을 받을 수 있다
    | "unsupported" // 이 브라우저는 웹 푸시를 못 한다
    | "denied" // 알림 권한을 거부했다 (기기 설정에서만 되돌릴 수 있다)
    | "off"
    | "on";

/** 화면에 보여 줄 상태를 고른다 */
export function pushView(env: { supported: boolean; ios: boolean; standalone: boolean; permission: NotificationPermission | null; subscribed: boolean }): PushView {
    if (!env.supported) return env.ios && !env.standalone ? "install" : "unsupported";
    if (env.permission === "denied") return "denied";
    return env.subscribed ? "on" : "off";
}
