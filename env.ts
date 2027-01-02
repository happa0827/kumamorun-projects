import { defineEnv, email, string } from "void/env";

export default defineEnv({
  // Google でのログイン。両方そろったときだけ有効になる（src/oauth.ts）。
  AUTH_GOOGLE_CLIENT_ID: string().optional(),
  AUTH_GOOGLE_CLIENT_SECRET: string().optional(),
  // 通知メール（src/server/mail.ts）。送信元と返信先は省略すると byhappa の共通アドレス。
  RESEND_API_KEY: string().optional(),
  MAIL_FROM: email().optional(),
  SUPPORT_EMAIL: email().optional(),
  // お問い合わせ（/contact）のボット対策の Cloudflare Turnstile（src/server/turnstile.ts）。
  // 開発では、なければ Cloudflare のテスト用のキー（必ず通る）を使う。本番では両方そろうまでお問い合わせを受け付けない。
  TURNSTILE_SITE_KEY: string().optional(),
  TURNSTILE_SECRET_KEY: string().optional(),
  // 管理者（/admin で完全版を承認し、キャラクターの画像を置く。src/server/admin.ts）。
  // account_id（user.id）か、確認済みのメールアドレスを、カンマで区切って並べる。なければ誰も管理者にならない。
  ADMINS: string().optional(),
});
