// GET はメールソフトの先読みでも届く。実際に停止するのは POST のみ。
import { defineHandler } from "void";
import { db, eq } from "void/db";
import { updateSubscriptions } from "@schema";
import { z } from "zod";

function page(content: string) {
  return new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>配信停止 | くまもーるん</title>
  <style>body{font:1rem/1.8 system-ui;max-width:36rem;margin:10vh auto;padding:1rem;color:#193b32}button{font:inherit;background:#165940;color:white;border:none;border-radius:.6rem;padding:.6rem 1rem;cursor:pointer}</style>
  <h1>くまもーるん</h1>${content}<p>サービスの利用に必要な重要なお知らせは引き続き届きます。</p></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      },
    },
  );
}
export const GET = defineHandler((c) => {
  if (!z.uuid().safeParse(c.req.query("token")).success) return c.notFound();
  return page(
    '<form method="post"><button type="submit">アップデート情報の配信を停止する</button></form>',
  );
});
export const POST = defineHandler(async (c) => {
  const token = z.uuid().safeParse(c.req.query("token"));
  if (!token.success) return c.notFound();
  const deleted = await db
    .delete(updateSubscriptions)
    .where(eq(updateSubscriptions.token, token.data))
    .returning({ id: updateSubscriptions.accountId });
  return page(
    deleted.length
      ? "<p>アップデート情報の配信を停止しました。</p>"
      : "<p>停止済みか、古いリンクです。現在の配信設定はサイトの設定画面で確認できます。</p>",
  );
});
