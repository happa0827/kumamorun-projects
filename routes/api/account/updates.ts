import { defineHandler } from "void";
import { requireAuth } from "void/auth";
import { z } from "zod";
import { parseBody } from "../../../src/server/body";
import { setSubscription } from "../../../src/server/subscriptions";

export const PUT = defineHandler(async (c) => {
  const user = requireAuth(c);
  if (c.req.header("origin") !== new URL(c.req.url).origin) return c.json({ error: "origin" }, 403);
  const body = await parseBody(c, z.object({ enabled: z.boolean() }));
  if (!body.ok) return body.response;
  if (!(await setSubscription(user, body.data.enabled)))
    return c.json({ error: "unverified" }, 403);
  return { enabled: body.data.enabled };
});
