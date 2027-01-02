import { announcements } from "@schema";
import { db, desc, eq, sql } from "void/db";
import { announcementLimit, type Draft, type Preview, type HistoryItem } from "../announcements";
import { visibleEmail } from "./family";
import { sha256Hex } from "./secrets";
import { compose, submitBatch, type Recipient } from "./announcement-mail";

const day = 86400000;
export function history(): Promise<HistoryItem[]> {
  const { id, category, audience, subject, recipients, status, createdAt } = announcements;
  return db
    .select({ id, category, audience, subject, recipients, status, createdAt })
    .from(announcements)
    .orderBy(desc(announcements.createdAt))
    .limit(15);
}

// 確認済みの本人の宛先のみ。通知先に登録された第三者や、旧アドレスの購読は使わない。
async function recipientsFor(draft: Draft) {
  const rows = await db.all<Recipient>(sql`
    SELECT lower(u.email) AS email, s.token AS token
    FROM "user" u
    LEFT JOIN approvals a ON a.account_id=u.id
    LEFT JOIN update_subscriptions s ON s.account_id=u.id AND s.email=lower(u.email)
    WHERE u.emailVerified=1
    AND (${draft.category}='important' OR s.token IS NOT NULL)
    AND (${draft.audience}='all' OR (${draft.audience}='full')=(a.account_id IS NOT NULL))
    ORDER BY lower(u.email), u.id`);
  const unique = new Map<string, Recipient>();
  for (const row of rows) {
    if (visibleEmail(row.email) && !unique.has(row.email)) {
      unique.set(row.email, {
        email: row.email,
        token: draft.category === "update" ? row.token : null,
      });
    }
  }
  return [...unique.values()];
}

export async function prepare(draft: Draft, origin: string) {
  const recipients = await recipientsFor(draft);
  const fingerprint = await sha256Hex(JSON.stringify([draft, recipients]));
  const [{ used }] = await db.all<{ used: number }>(
    sql`SELECT coalesce(sum(recipients),0) AS used FROM announcements WHERE created_at>${Date.now() - day} AND status!='rejected'`,
  );
  const { from, subject, text, replyTo } = compose(draft, null, origin);
  const preview: Preview = {
    count: recipients.length,
    remaining: Math.max(0, announcementLimit - used),
    fingerprint,
    from,
    subject,
    text,
    replyTo,
  };
  return { preview, recipients };
}

export async function distribute(
  draft: Draft,
  origin: string,
  admin: { id: string; email: string; emailVerified?: boolean | null },
  confirmation: string | null,
) {
  const test = confirmation === null;
  let recipients: Recipient[];
  if (test) {
    if (!admin.emailVerified || !visibleEmail(admin.email.toLowerCase())) return "unverified";
    recipients = [{ email: admin.email, token: null }];
  } else {
    const current = await prepare(draft, origin);
    if (current.preview.fingerprint !== confirmation) return "changed";
    recipients = current.recipients;
  }
  if (!recipients.length) return "empty";
  const n = recipients.length;
  const now = Date.now();
  const audience = test ? "test" : draft.audience;
  // テストを含む直近24時間の上限と、本配信の二重クリックを1つの書き込みで判定。
  // 拒否が確定した場合だけ同一内容の再試行を許す。通信断時は履歴を残す。
  const prefix = test ? crypto.randomUUID() : await sha256Hex(JSON.stringify(draft));
  const id = prefix + ":" + crypto.randomUUID();
  const reserved = await db.all<{ id: string }>(sql`
    INSERT INTO announcements (id,admin_id,category,audience,subject,recipients,status,created_at)
    SELECT ${id},${admin.id},${draft.category},${audience},${draft.subject},${n},'pending',${now}
    WHERE (SELECT coalesce(sum(recipients),0) FROM announcements
      WHERE created_at>${now - day} AND status!='rejected')+${n}<=${announcementLimit}
    AND NOT EXISTS (SELECT 1 FROM announcements WHERE created_at>${now - day}
      AND status!='rejected' AND substr(id,1,instr(id,':')-1)=${prefix})
    RETURNING id`);
  if (!reserved.length) return "blocked";
  const status = await submitBatch(draft, recipients, origin, id, test).catch(
    () => "unknown" as const,
  );
  await db.update(announcements).set({ status }).where(eq(announcements.id, id));
  return status;
}
