import { ApiError, apiFetch } from "@/lib/api";

export { type PushView, pushView } from "@/lib/push-view";

/* 휴대폰 알림(웹 푸시). 서버 API: GET /push/public-key, POST·DELETE /push/subscriptions (키가 없는 서버는 모두 404) */

export function pushEnv() {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    // iPadOS는 맥처럼 보이므로 터치 지점 수로 가린다
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    return { supported, ios, standalone, permission: supported ? Notification.permission : null };
}

const register = () => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);

/** 서버가 푸시를 켰는지. 꺼진 서버(404)면 false */
export async function pushAvailable() {
    try {
        await apiFetch("/push/public-key");
        return true;
    } catch (e) {
        if (e instanceof ApiError && e.status === 404) return false;
        throw e;
    }
}

const save = (sub: PushSubscription) =>
    apiFetch("/push/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });

/** 지금 구독이 있으면 서버에 다시 등록한다. 구독은 로그인 세션에 묶이므로, 다시 로그인한 뒤에도 새 세션으로 받게 한다 */
export async function currentSubscription() {
    const reg = await register();
    const sub = await reg.pushManager.getSubscription();
    if (sub) await save(sub);
    return sub;
}

function base64UrlToBytes(s: string) {
    const b64 = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** 버튼을 누른 순간에 불러야 한다 (iOS는 사용자 동작 안에서만 권한을 물을 수 있다). 허용하지 않으면 false */
export async function enablePush() {
    if ((await Notification.requestPermission()) !== "granted") return false;
    const { publicKey } = await (await apiFetch("/push/public-key")).json();
    const reg = await register();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) });
    await save(sub);
    return true;
}

export async function disablePush() {
    const reg = await register();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const { endpoint } = sub;
    await sub.unsubscribe();
    await apiFetch("/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint }) });
}
