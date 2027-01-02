import { defineConfig } from "void/config";

export default defineConfig({
  routing: {
    typedRoutes: true,
  },
  worker: {
    compatibility_date: "2026-02-24",
  },
  // 公開のしかた。書いておかないと、Void は今の Worker の設定を引き継げずにデプロイを止める。
  // 同名の旧 D1 と取り違えないよう、byhappa.com 側のアカウントと DB を指定する。
  // preview_urls は、デプロイ時に新しい版を本番に切り替える前の確認に使う。
  cloudflare: {
    account_id: "6604eb14c767825e28ceee1b312a0a5c",
    d1_databases: [
      {
        binding: "DB",
        database_name: "kumamorun-project-db",
        database_id: "a31a1585-4e7a-4dbf-9cc7-4bc42e932367",
        migrations_dir: "./db/migrations",
      },
    ],
    workers_dev: true,
    preview_urls: true,
    routes: [{ pattern: "kumamorun.byhappa.com", custom_domain: true }],
  },
  head: {
    title: "くまもーるん",
    // Arc UI のアクセント色。data-theme（light / dark）は下のスクリプトが描画の前に決める。
    htmlAttrs: { lang: "ja", "data-accent": "green" },
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "description", content: "くまもーるんの今の守り状態を見るサイト" },
    ],
    link: [
      // アイコン。元の絵は public/favicon.ico（縦長）。icon.png はそれに透明の余白を足して正方形にしたもの、
      // apple-touch-icon.png は白地にしたもの（iOS は透明を黒で塗るため）。
      { rel: "icon", type: "image/png", sizes: "256x256", href: "/icon.png" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Inter:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;700&display=swap",
      },
    ],
    script: [
      {
        // 保存した設定 → OS の設定の順でテーマを決める。描画の前に走らせて、ちらつきを防ぐ。
        innerHTML:
          'try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}',
      },
    ],
  },
});
