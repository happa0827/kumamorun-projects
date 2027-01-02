import { sendEmail } from "void/email";
import { env } from "void/env";

type Notification = { subject: string; text: string } & (
  | { kind: "purchase"; to: string[] }
  | { kind: "contact"; replyTo: string }
);

export function mailEnabled(): boolean {
  return import.meta.env.DEV || !!env.RESEND_API_KEY;
}

/** 開発時は外部に送らない。本番で送信に失敗しても別の経路で再送しない。 */
export async function sendNotification(mail: Notification): Promise<boolean> {
  const subject = "【くまもーるん】" + mail.subject.replace(/[\r\n]+/g, " ");
  const text = mail.text;
  if (import.meta.env.DEV) {
    const result = await sendEmail({
      from: "くまもーるん <noreply@kumamorun.localhost>",
      to: mail.kind === "purchase" ? mail.to : ["contact@kumamorun.localhost"],
      replyTo: mail.kind === "contact" ? mail.replyTo : "contact@kumamorun.localhost",
      subject,
      text,
    });
    return result.ok;
  }

  const key = env.RESEND_API_KEY;
  if (!key) return false;

  const support = env.SUPPORT_EMAIL ?? "support@service.byhappa.com";
  const from = env.MAIL_FROM ?? "noreply@notify.byhappa.com";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: "くまもーるん <" + from + ">",
      to: mail.kind === "purchase" ? mail.to : [support],
      reply_to: mail.kind === "contact" ? mail.replyTo : support,
      subject,
      text,
    }),
  });
  // エラー本文には宛先などの個人情報が含まれうる。
  if (!response.ok) throw new Error("Resend HTTP " + response.status);
  return true;
}
