import { sendEmail } from "void/email";
import { env } from "void/env";
import { categories, type Draft } from "../announcements";

export type Recipient = { email: string; token: string | null };
export function compose(draft: Draft, token: string | null, origin: string, test = false) {
  const update = draft.category === "update";
  const from = update ? "news@notify.byhappa.com" : (env.MAIL_FROM ?? "noreply@notify.byhappa.com");
  const replyTo = env.SUPPORT_EMAIL ?? "support@service.byhappa.com";
  const unsubscribe =
    update && token ? origin + "/api/unsubscribe?token=" + encodeURIComponent(token) : null;
  const footer = update
    ? "配信停止: " + (unsubscribe ?? "（本配信で専用リンクを挿入します）")
    : "サービスのご利用に必要なため、配信設定にかかわらずお届けしています。";
  return {
    from: "くまもーるん <" + from + ">",
    replyTo,
    subject: (test ? "【テスト】" : "") + "【くまもーるん】" + draft.subject,
    text: [
      categories[draft.category],
      "",
      draft.body,
      "",
      "---",
      "くまもーるん " + origin,
      "お問い合わせ: " + replyTo,
      footer,
    ].join("\n"),
    unsubscribe,
  };
}

export async function submitBatch(
  draft: Draft,
  recipients: Recipient[],
  origin: string,
  id: string,
  test: boolean,
) {
  const messages = recipients.map(({ email, token }) => {
    const { replyTo, unsubscribe, ...mail } = compose(draft, token, origin, test);
    return {
      ...mail,
      to: [email],
      reply_to: replyTo,
      ...(unsubscribe
        ? {
            headers: {
              "List-Unsubscribe": "<" + unsubscribe + ">",
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }
        : {}),
    };
  });
  if (import.meta.env.DEV) {
    for (const m of messages) {
      const result = await sendEmail({
        to: m.to,
        from: m.from,
        replyTo: m.reply_to,
        subject: m.subject,
        text: m.text,
      });
      if (!result.ok) return "unknown";
    }
    return "accepted";
  }
  if (!env.RESEND_API_KEY) return "rejected";
  const response = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Idempotency-Key": id,
      "x-batch-validation": "strict",
    },
    body: JSON.stringify(messages),
  });
  // 受け付けたか不明なときは、宛先を二重に通知しないよう自動再送しない。
  if (!response.ok)
    return [400, 401, 403, 422, 429].includes(response.status) ? "rejected" : "unknown";
  const result = (await response.json()) as { data?: { id: string }[] };
  return result.data?.length === messages.length && result.data.every((item) => item.id)
    ? "accepted"
    : "unknown";
}
