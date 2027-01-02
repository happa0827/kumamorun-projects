import { defineHandler } from "void";
import { z } from "zod";
import { requireAdmin } from "../../../src/server/admin";
import { parseBody } from "../../../src/server/body";
import { history, prepare, distribute } from "../../../src/server/announcements";

const body = z.object({
  action: z.enum(["preview", "test", "send"]),
  confirmation: z.string().length(64).optional(),
  draft: z.object({
    category: z.enum(["important", "update"]),
    audience: z.enum(["all", "full", "demo"]),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^\r\n]+$/),
    body: z.string().trim().min(1).max(5000),
  }),
});
export const POST = defineHandler(async (c) => {
  const admin = requireAdmin(c);
  const url = new URL(c.req.url);
  if (c.req.header("origin") !== url.origin) return c.json({ error: "origin" }, 403);
  const parsed = await parseBody(c, body);
  if (!parsed.ok) return parsed.response;
  const { action, draft, confirmation } = parsed.data;
  const origin = import.meta.env.DEV ? url.origin : "https://kumamorun.byhappa.com";
  if (action === "preview") return { preview: (await prepare(draft, origin)).preview };
  if (!confirmation && action !== "test") return c.json({ error: "preview_required" }, 422);
  const result = await distribute(
    draft,
    origin,
    admin,
    action === "test" ? null : (confirmation ?? ""),
  );
  return { result, history: await history() };
});
