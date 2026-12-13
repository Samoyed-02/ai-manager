import { test } from "node:test";
import assert from "node:assert/strict";

const { pushView } = await import("./push-view.ts");
const base = { supported: true, ios: true, standalone: true, permission: "default", subscribed: false };

test("pushView: 아이폰 사파리 안이면 홈 화면 추가 안내", () => {
    assert.equal(pushView({ ...base, supported: false, standalone: false }), "install");
});
test("pushView: 푸시를 못 하는 다른 브라우저는 unsupported", () => {
    assert.equal(pushView({ ...base, supported: false, ios: false, standalone: false }), "unsupported");
    assert.equal(pushView({ ...base, supported: false }), "unsupported"); // 홈 화면 앱인데도 없음(iOS 16.3 이하)
});
test("pushView: 권한 거부가 구독 여부보다 먼저", () => {
    assert.equal(pushView({ ...base, permission: "denied", subscribed: true }), "denied");
});
test("pushView: 구독 여부로 on/off", () => {
    assert.equal(pushView({ ...base, permission: "granted", subscribed: true }), "on");
    assert.equal(pushView(base), "off");
});
