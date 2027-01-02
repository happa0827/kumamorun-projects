import { updateSubscriptions } from "@schema";
import { and, db, eq, sql } from "void/db";
import { visibleEmail } from "./family";

export async function subscribed(id: string, email: string) {
  const [row] = await db
    .select({ id: updateSubscriptions.accountId })
    .from(updateSubscriptions)
    .where(
      and(
        eq(updateSubscriptions.accountId, id),
        eq(updateSubscriptions.email, email.toLowerCase()),
      ),
    );
  return !!row;
}

export async function setSubscription(
  user: { id: string; email: string; emailVerified?: boolean | null },
  enabled: boolean,
) {
  if (!enabled) {
    await db.delete(updateSubscriptions).where(eq(updateSubscriptions.accountId, user.id));
    return true;
  }
  const email = user.email.toLowerCase();
  if (!user.emailVerified || !visibleEmail(email)) return false;
  const values = { email, token: crypto.randomUUID(), subscribedAt: Date.now() };
  await db
    .insert(updateSubscriptions)
    .values({ accountId: user.id, ...values })
    .onConflictDoUpdate({
      target: updateSubscriptions.accountId,
      set: values,
      setWhere: sql`${updateSubscriptions.email} <> ${email}`,
    });
  return true;
}
