// 수피 서비스 워커: 웹 푸시만 다룬다 (오프라인 캐시는 하지 않는다)
// 서버 페이로드: { title, body, notificationId, url }

self.addEventListener("install", () => self.skipWaiting());
// 열려 있는 창을 바로 맡아야 알림을 눌렀을 때 그 창을 이동시킬 수 있다
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch {}
    // iOS는 받은 푸시마다 반드시 알림을 띄워야 한다 (안 띄우면 구독이 끊긴다)
    event.waitUntil(
        self.registration.showNotification(data.title || "수피", {
            body: data.body || "",
            icon: "/icon-192.png",
            tag: data.notificationId,
            data: { url: data.url || "/", notificationId: data.notificationId },
        }),
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = new URL(event.notification.data?.url || "/", self.location.origin);
    if (url.origin !== self.location.origin) return; // 내 앱 주소만 연다
    event.waitUntil(
        (async () => {
            const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
            const win = wins.find((w) => new URL(w.url).origin === url.origin);
            if (win) {
                try {
                    await win.focus();
                    if (await win.navigate(url.href)) return;
                } catch {}
            }
            await self.clients.openWindow(url.href);
        })(),
    );
});
