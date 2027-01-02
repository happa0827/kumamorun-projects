// ローカル専用。新しいテストアカウントと配信履歴が残るため、使い捨ての開発 DB で実行する。
// ADMINS=admin-notices@example.com devbox run -- bun run dev --host 127.0.0.1 --port 5194 --strictPort
// 別の端末から devbox run -- node scripts/smoke-announcements.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:5194";
const secret = readFileSync("./.void/dev-trigger-token", "utf8").trim();
const inbox = async () =>
  (await fetch(origin + "/__void/inbox", { headers: { "x-void-dev-trigger": secret } })).text();
async function call(path, body, cookie = "", method = "POST") {
  return fetch(origin + path, {
    headers: { origin, "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
    method,
    redirect: "manual",
  });
}
async function signIn(email) {
  const r = await call("/api/auth/email-otp/send-verification-otp", { email, type: "sign-in" });
  assert.equal(r.status, 200, "issue OTP");
  let otp;
  for (let i = 0; i < 10 && !otp; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const row = (await inbox())
      .split("<tr>")
      .find((s) => s.includes(email) && s.includes("ログインコード:"));
    otp = row?.match(/ログインコード: (\d{6})/)?.[1];
  }
  assert.ok(otp);
  const s = await call("/api/auth/sign-in/email-otp", { email, otp });
  assert.equal(s.status, 200, "sign in");
  return s.headers
    .getSetCookie()
    .map((x) => x.split(";")[0])
    .join("; ");
}
const admin = await signIn("admin-notices@example.com");
const path = "/api/admin/announcements";
const draft = {
  category: "important",
  audience: "all",
  subject: "お知らせ" + Date.now(),
  body: "保守作業",
};
const post = async (action, d = draft, confirmation) => {
  const r = await call(path, { draft: d, action, confirmation }, admin);
  assert.equal(r.status, 200, action);
  return r.json();
};
const preview = async (d) => (await post("preview", d)).preview;
const email = "guest" + Date.now() + "@example.com";
const user = await signIn(email);
const update = { ...draft, category: "update" };
assert.equal((await call(path, { draft, action: "preview" }, user)).status, 404);
console.log("non-admin refused");
const prior = (await preview(update)).count;
const full = (await preview({ ...update, audience: "full" })).count;
assert.equal((await call("/api/account/kind", { kind: "adult", updates: true }, user)).status, 200);
const opted = await preview(update);
assert.equal(opted.count, prior + 1);
assert.equal((await preview({ ...update, audience: "full" })).count, full);
assert.equal((await preview({ ...update, audience: "demo" })).count, opted.count - full);
console.log("opt-in, audience ok");
const put = async (enabled) =>
  assert.equal((await call("/api/account/updates", { enabled }, user, "PUT")).status, 200);
await put(false);
assert.equal((await post("send", update, opted.fingerprint)).result, "changed");
await put(true);
const p = await preview(update);
assert.equal((await call(path, { draft: update, action: "send" }, admin)).status, 422);
const test = await post("test", update);
assert.equal(test.result, "accepted");
const results = await Promise.all([
  post("send", update, p.fingerprint),
  post("send", update, p.fingerprint),
]);
assert.deepEqual(new Set(results.map((x) => x.result)), new Set(["accepted", "blocked"]));
console.log("opt-out race, self-test and double click ok");
const row = (await inbox())
  .split("<tr>")
  .find((s) => s.includes(email) && s.includes(draft.subject));
assert.ok(row);
const link = row.match(/href="(\/__void\/inbox\/dev_[^"]+)"/)[1];
const html = await (await fetch(origin + link, { redirect: "error" })).text();
const token = html.match(/unsubscribe\?token=([a-f0-9-]+)/)?.[1];
assert.ok(token, "link in inbox");
const stop = origin + "/api/unsubscribe?token=" + token;
assert.equal((await fetch(stop)).status, 200);
assert.equal((await preview(update)).count, p.count);
const unsub = await fetch(stop, {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: "List-Unsubscribe=One-Click",
});
assert.equal(unsub.status, 200);
assert.equal((await preview(update)).count, prior);
await put(true);
await fetch(stop, { method: "POST" });
assert.equal((await preview(update)).count, p.count);
await put(false);
assert.ok((await preview(draft)).count > prior);
console.log("GET safe, anonymous POST, stale token and required notifications ok");
for (const [page, cookie, phrase] of [
  ["/admin", admin, "お知らせメール"],
  ["/settings", user, "メール通知"],
]) {
  const r = await fetch(origin + page, { headers: { cookie } });
  assert.ok((await r.text()).includes(phrase), page);
}
console.log("admin and settings SSR OK");
