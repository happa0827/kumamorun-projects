import { afterEach, expect, test, vi } from "vite-plus/test";
import { sendEmail } from "void/email";
import { z } from "zod";
import { submitBatch } from "../src/server/announcement-mail";
import type { Draft } from "../src/announcements";

vi.mock("void/env", () => ({ env: { RESEND_API_KEY: "test-key" } }));
vi.mock("void/email", () => ({ sendEmail: vi.fn(async () => ({ ok: true })) }));
const origin = "https://kumamorun.byhappa.com";
const batchSchema = z.array(
  z.looseObject({ from: z.string(), text: z.string(), headers: z.unknown().optional() }),
);
const draft: Draft = {
  category: "update",
  audience: "all",
  subject: "新版",
  body: "更新しました。",
};
const recipients = [
  { email: "one@example.org", token: crypto.randomUUID() },
  { email: "two@example.org", token: crypto.randomUUID() },
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
function production(status = 200) {
  vi.stubEnv("DEV", false);
  const request = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ data: [{ id: "1" }, { id: "2" }] }, { status }),
  );
  vi.stubGlobal("fetch", request);
  return request;
}
test("希望者にのみ使う停止リンクを個別の本文とヘッダーに入れる", async () => {
  const request = production();
  expect(await submitBatch(draft, recipients, origin, "batch-id", false)).toBe("accepted");
  const [url, init] = request.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails/batch");
  expect(init.headers).toMatchObject({ "Idempotency-Key": "batch-id" });
  const batch = batchSchema.parse(await new Response(init.body).json());
  expect(batch).toHaveLength(2);
  for (const [index, { email, token }] of recipients.entries()) {
    const link = origin + "/api/unsubscribe?token=" + token;
    expect(batch[index]).toMatchObject({
      from: "くまもーるん <news@notify.byhappa.com>",
      to: [email],
      reply_to: "support@service.byhappa.com",
      text: expect.stringContaining(link),
      headers: {
        "List-Unsubscribe": "<" + link + ">",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    expect(batch[index].text).not.toContain(recipients[1 - index].token);
  }
});
test("重要通知では購読停止リンクやトークンを送らない", async () => {
  const request = production();
  await submitBatch({ ...draft, category: "important" }, recipients, origin, "important-id", false);
  const [message] = batchSchema.parse(await new Response(request.mock.calls[0][1].body).json());
  expect(message.from).toContain("noreply@notify.byhappa.com");
  expect(message.headers).toBeUndefined();
  expect(message.text).not.toContain("/unsubscribe");
});
test("テストは動作する停止リンクを持たず開発時に外に出ない", async () => {
  const request = production();
  vi.stubEnv("DEV", true);
  await submitBatch(draft, [{ email: "admin@example.org", token: null }], origin, "test-id", true);
  expect(request).not.toHaveBeenCalled();
  expect(sendEmail).toHaveBeenCalledWith(
    expect.objectContaining({
      to: ["admin@example.org"],
      subject: expect.stringContaining("【テスト】"),
      text: expect.not.stringContaining("/unsubscribe"),
    }),
  );
});
test.each([
  [429, "rejected"],
  [503, "unknown"],
] as const)("受付失敗と結果不明を区別する: %i", async (status, expected) => {
  const request = production(status);
  expect(await submitBatch(draft, recipients, origin, "id", false)).toBe(expected);
  expect(request).toHaveBeenCalledOnce();
});
