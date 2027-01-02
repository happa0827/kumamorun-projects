// POST /api/account/kind  アカウントの種類を選ぶ（一度だけ。あとから変えない）。
//   { kind: "adult" }   大人になる
//   { kind: "parent" }  新しい家族を作って親になる
//   { inviteCode }      招待コードで家族に入る（親か子供かはコードが決める。画面は先に invite-preview で見せる）
// 成功: { kind }。失敗: 409 already_chosen、400 invalid_code（不明、使用済み、期限切れ）、
// 403 family_full（子供のコードで、家族の子供が上限。コードは使わない）、
// 429 too_many_attempts（招待コードを試しすぎた。Retry-After 秒のあとに試せる）。
import { defineHandler } from "void";
import { requireAuth } from "void/auth";
import { z } from "zod";
import { parseBody } from "../../../src/server/body";
import { chooseKind, type ChooseResult, joinWithInvite } from "../../../src/server/family";
import { limitInviteAttempt } from "../../../src/server/invite-limit";
import { setSubscription } from "../../../src/server/subscriptions";

const Body = z.union([
  z.object({ kind: z.enum(["adult", "parent"]), updates: z.boolean().optional() }),
  z.object({ inviteCode: z.string().trim().min(1).max(40), updates: z.boolean().optional() }),
]);

export const POST = defineHandler(async (c) => {
  const user = requireAuth(c);
  const body = await parseBody(c, Body);
  if (!body.ok) return body.response;
  if (body.data.updates && c.req.header("origin") !== new URL(c.req.url).origin)
    return c.json({ error: "origin" }, 403);

  let result: ChooseResult;
  if ("kind" in body.data) {
    result = await chooseKind(user.id, body.data.kind);
  } else {
    const limited = await limitInviteAttempt(c, user.id);
    if (limited) return limited;
    result = await joinWithInvite(user.id, body.data.inviteCode);
  }
  if (result.ok) {
    if (body.data.updates) await setSubscription(user, true);
    return { kind: result.kind };
  }
  const status = { already_chosen: 409, invalid_code: 400, family_full: 403 } as const;
  return c.json({ error: result.error }, status[result.error]);
});
