export const categories = { important: "重要なお知らせ", update: "アップデート情報" };
export const audiences = {
  all: "全エディション",
  full: "完全版のみ",
  demo: "体験版のみ",
  test: "自分にテスト",
};
export const deliveryStatus = {
  pending: "送信中・結果未確認",
  accepted: "受付済み",
  rejected: "受付失敗",
  unknown: "結果不明",
};
export const announcementLimit = 80;
export type Draft = {
  category: keyof typeof categories;
  audience: Exclude<keyof typeof audiences, "test">;
  subject: string;
  body: string;
};
export type Preview = {
  count: number;
  remaining: number;
  fingerprint: string;
  from: string;
  subject: string;
  text: string;
  replyTo: string;
};
export type HistoryItem = {
  id: string;
  category: string;
  audience: string;
  status: string;
  createdAt: number;
  subject: string;
  recipients: number;
};
