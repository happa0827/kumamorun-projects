// アプリとサイトの約束（docs/void-migration.md の「スキーマ」）。変えるときは kumamorun-tauri も直す。
// 認証のテーブル（ユーザー、セッション、パスキー、OAuth）は Void が作る。account_id はその user.id を指す。
// 時刻はすべて Unix ミリ秒。
import { sql } from "void/db";
import { check, index, integer, primaryKey, sqliteTable, text } from "void/schema-d1";

/** 端末ごとのトークン。トークンそのものではなく SHA-256 のハッシュを持つ。 */
export const devices = sqliteTable("devices", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: integer("created_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  revokedAt: integer("revoked_at"),
});

/** ディープリンクの使い捨てコード。短時間で失効し、一度しか使えない。 */
export const loginCodes = sqliteTable("login_codes", {
  codeHash: text("code_hash").primaryKey(),
  accountId: text("account_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
  usedAt: integer("used_at"),
});

/** スタート制限。形の検証はアプリ（Rust）が行うので JSON のまま持つ。 */
export const settings = sqliteTable("settings", {
  accountId: text("account_id").primaryKey(),
  restrictionsJson: text("restrictions_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** 当日の記録と直近7日の履歴。日付ごとの行。 */
export const daily = sqliteTable(
  "daily",
  {
    accountId: text("account_id").notNull(),
    date: text("date").notNull(), // "YYYY-MM-DD"
    plays: integer("plays").notNull(),
    failures: integer("failures").notNull(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.date] })],
);

/**
 * 進化段階（0〜5）と花の数。
 * evolved_on は最後に進化した日（日本時間の YYYY-MM-DD）。子供は1日に1回しか進化できない（/evolve）。
 */
export const progress = sqliteTable(
  "progress",
  {
    accountId: text("account_id").primaryKey(),
    stage: integer("stage").notNull().default(0),
    flowers: integer("flowers").notNull().default(0),
    evolvedOn: text("evolved_on"),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    check("progress_stage_range", sql`${t.stage} BETWEEN 0 AND 5`),
    check("progress_flowers_nonnegative", sql`${t.flowers} >= 0`),
  ],
);

/**
 * ショップ（旧 happa0827/kumamorun の交換所）の設定。アカウントにつき1行。サイトだけが使い、アプリは読まない。
 * 行がなければ既定の品（src/server/shop.ts の DEFAULT_ITEMS）を使う。
 * items_json は [{ id, name, price }]、notify_emails_json は購入を知らせる宛先の配列。形は src/server/shop.ts が検証する。
 */
export const shop = sqliteTable("shop", {
  accountId: text("account_id").primaryKey(),
  itemsJson: text("items_json").notNull(),
  notifyEmailsJson: text("notify_emails_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/**
 * 購入の記録。品の名前と値段は購入したときの写しを持つ（あとで品を変えても記録は変わらない）。
 * handed_at は品を本人に渡した時刻。まだ渡していなければ NULL。チェックするのは品を決める人（大人は自分、子供なら親）。
 * handed_by はチェックした人の user.id。親が複数いても、誰が渡したかわかるようにする。
 */
export const purchases = sqliteTable(
  "purchases",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    itemName: text("item_name").notNull(),
    price: integer("price").notNull(),
    purchasedAt: integer("purchased_at").notNull(),
    handedAt: integer("handed_at"),
    handedBy: text("handed_by"),
  },
  (t) => [
    index("purchases_account_time").on(t.accountId, t.purchasedAt),
    check("purchases_price_positive", sql`${t.price} >= 1`),
  ],
);

/**
 * アカウントの種類。サイトだけが使い、アプリは読まない。行がなければ、まだ種類を選んでいない（/welcome で選ぶ）。
 * - adult: 大人。自分でアプリを使い、全部を自分で管理する。家族には入らない。
 * - parent: 親。家族の子供の状況を見て、ショップの品と通知先を決める。自分ではアプリを使わない。
 * - child: 子供。アプリを使い、花でショップの品を買う。スタート制限は自分（アプリ）で変えられる。
 * 家族は family_id でまとめる（家族そのものの表は持たない）。親も子供も複数でよい。
 */
export const members = sqliteTable(
  "members",
  {
    accountId: text("account_id").primaryKey(),
    kind: text("kind", { enum: ["adult", "parent", "child"] }).notNull(),
    familyId: text("family_id"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("members_family").on(t.familyId),
    check("members_kind", sql`${t.kind} IN ('adult', 'parent', 'child')`),
    // 大人だけが家族を持たない
    check("members_family_by_kind", sql`(${t.kind} = 'adult') = (${t.familyId} IS NULL)`),
  ],
);

/**
 * 家族への招待コード。親が発行し、Google で登録した親か子供が /welcome で使う。一度しか使えない。
 * id は親が一覧から取り消すときに使う（code_hash は短いコードから求められるので、画面に出さない）。
 */
export const familyInvites = sqliteTable(
  "family_invites",
  {
    codeHash: text("code_hash").primaryKey(),
    id: text("id").unique(),
    familyId: text("family_id").notNull(),
    kind: text("kind", { enum: ["parent", "child"] }).notNull(),
    createdBy: text("created_by").notNull(),
    expiresAt: integer("expires_at").notNull(),
    usedAt: integer("used_at"),
  },
  (t) => [check("family_invites_kind", sql`${t.kind} IN ('parent', 'child')`)],
);

/** 親が作った子供（Google なし）が、サイトにログインするための使い捨てコード。一度しか使えない。 */
export const childSignInCodes = sqliteTable("child_sign_in_codes", {
  codeHash: text("code_hash").primaryKey(),
  accountId: text("account_id").notNull(),
  createdBy: text("created_by").notNull(),
  expiresAt: integer("expires_at").notNull(),
  usedAt: integer("used_at"),
});

/**
 * 試した回数の上限（src/server/rate-limit.ts）。Better Auth の外の経路（招待コードの入力など）に使う。
 * key は「何を」「誰が」の組（例: "invite:account:<ID>"、"invite:ip:<IP>"）。reset_at を過ぎたら数え直す。
 */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: integer("reset_at").notNull(),
});

/**
 * アカウントの写真。アカウントにつき1行。アプリは GET /api/app/v1/profile で data: URL として受け取る。
 * 画面で正方形（AVATAR_SIZE）に縮めてから送るので小さい。R2 を使わずに D1 に置く。
 * data は画像のバイト列の base64。形と大きさは src/server/avatar.ts が確かめる。
 * 置いたら user.image を /api/avatars/<account_id>?v=<updated_at> にする（Google の写真の代わりに出る）。
 */
export const avatars = sqliteTable("avatars", {
  accountId: text("account_id").primaryKey(),
  contentType: text("content_type").notNull(),
  data: text("data").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/**
 * お問い合わせとフィードバック（/contact）。ログインしていなくても送れる。サイトだけが使い、アプリは読まない。
 * account_id は送ったときにログインしていた人の user.id（していなければ NULL）。
 * email は返事の宛先として本人が入れたもの。いまは必ず入る（/api/contact が確かめる）。
 * 列が NULL を許すのは、任意だったころの行のため（NOT NULL にするにはテーブルを作り直すことになる）。
 * notified_at は運営者へ通知のメールを送れた時刻。送れなければ NULL のまま残る（内容は D1 で確かめる）。
 */
export const contactMessages = sqliteTable(
  "contact_messages",
  {
    id: text("id").primaryKey(),
    category: text("category", { enum: ["question", "bug", "idea", "other"] }).notNull(),
    message: text("message").notNull(),
    email: text("email"),
    accountId: text("account_id"),
    userAgent: text("user_agent"),
    createdAt: integer("created_at").notNull(),
    notifiedAt: integer("notified_at"),
  },
  (t) => [
    index("contact_messages_time").on(t.createdAt),
    check("contact_messages_category", sql`${t.category} IN ('question', 'bug', 'idea', 'other')`),
  ],
);

/**
 * 完全版の承認（docs/demo-edition.md）。アカウントにつき0か1行。行があれば完全版、なければデモ版。
 * approved_by は承認した管理者の user.id。公開の時点の既存アカウントをマイグレーションで入れた行は NULL。
 */
export const approvals = sqliteTable("approvals", {
  accountId: text("account_id").primaryKey(),
  approvedAt: integer("approved_at").notNull(),
  approvedBy: text("approved_by"),
  note: text("note"),
});

/**
 * キャラクターの画像の公開の記録（src/server/edition.ts）。いちばん新しい行の version が、
 * /sync の charactersVersion と、端末に渡す画像の組を決める。画像そのものは KV の
 * "characters-release:<version>:<key>" にあり、公開したあとは変えない。
 * 版を D1 に置くのは、KV は書いてから届くまでに時間差があり、/sync と画像の配信で版がずれうるため。
 */
export const characterReleases = sqliteTable(
  "character_releases",
  {
    version: text("version").primaryKey(),
    publishedAt: integer("published_at").notNull(),
    publishedBy: text("published_by").notNull(),
    /** この版の画像を KV から消した時刻。次の版が出てから PRUNE_AFTER_MS を過ぎると消す。まだなら NULL */
    prunedAt: integer("pruned_at"),
  },
  (t) => [index("character_releases_time").on(t.publishedAt)],
);

/** ライブ状況。アカウントにつき1行。updated_at はサーバーが入れる。 */
export const liveStatus = sqliteTable("live_status", {
  accountId: text("account_id").primaryKey(),
  appRunning: integer("app_running").notNull(),
  bodyJson: text("body_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** 行がある間だけアップデート情報を購読する。再登録時は停止用のトークンを更新する。 */
export const updateSubscriptions = sqliteTable("update_subscriptions", {
  accountId: text("account_id").primaryKey(),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  subscribedAt: integer("subscribed_at").notNull(),
});

/** 一斉メールの予約と受付結果。本文や宛先一覧は保存しない。 */
export const announcements = sqliteTable(
  "announcements",
  {
    id: text("id").primaryKey(),
    adminId: text("admin_id").notNull(),
    category: text("category").notNull(),
    audience: text("audience").notNull(),
    subject: text("subject").notNull(),
    recipients: integer("recipients").notNull(),
    status: text("status").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("announcements_time").on(t.createdAt)],
);
