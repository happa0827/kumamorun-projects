import { afterEach, expect, test, vi } from "vite-plus/test";
import { sendEmail } from "void/email";
import { mailEnabled, sendNotification } from "../src/server/mail";

const settings = vi.hoisted(() => ({ RESEND_API_KEY: "test-key" }));
vi.mock("void/env", () => ({ env: settings }));
vi.mock("void/email", () => ({ sendEmail: vi.fn(async () => ({ ok: true })) }));

const purchase = {
  kind: "purchase" as const,
  to: ["parent@example.org"],
  subject: "購入通知: 花",
  text: "通知本文",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  settings.RESEND_API_KEY = "test-key";
});

function production(status = 200) {
  vi.stubEnv("DEV", false);
  const request = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}", { status }));
  vi.stubGlobal("fetch", request);
  return request;
}

test("購入通知の返信先はサポート窓口", async () => {
  const request = production();
  expect(await sendNotification(purchase)).toBe(true);
  const [url, init] = request.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(init.headers).toMatchObject({ Authorization: "Bearer test-key" });
  expect(await new Response(init.body).json()).toEqual({
    from: "くまもーるん <noreply@notify.byhappa.com>",
    to: purchase.to,
    reply_to: "support@service.byhappa.com",
    subject: "【くまもーるん】購入通知: 花",
    text: purchase.text,
  });
});

test("お問い合わせはサポート宛て、返信先は利用者", async () => {
  const request = production();
  await sendNotification({
    kind: "contact",
    replyTo: "user@example.org",
    subject: "質問",
    text: "本文",
  });
  expect(await new Response(request.mock.calls[0][1].body).json()).toMatchObject({
    to: ["support@service.byhappa.com"],
    reply_to: "user@example.org",
  });
});

test("Resend が失敗しても二重送信しない", async () => {
  const request = production(429);
  await expect(sendNotification(purchase)).rejects.toThrow("Resend HTTP 429");
  expect(request).toHaveBeenCalledOnce();
  expect(sendEmail).not.toHaveBeenCalled();
});

test("本番でキーがなければ通知を無効にする", async () => {
  const request = production();
  settings.RESEND_API_KEY = "";
  expect(mailEnabled()).toBe(false);
  expect(await sendNotification(purchase)).toBe(false);
  expect(sendEmail).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

test("開発ではキーがあってもローカルだけに送る", async () => {
  const request = production();
  vi.stubEnv("DEV", true);
  expect(await sendNotification(purchase)).toBe(true);
  expect(sendEmail).toHaveBeenCalledOnce();
  expect(request).not.toHaveBeenCalled();
});
