import { useState } from "react";
import { Button } from "@/components/arc/button/button";
import { ConfirmDialog } from "./confirm-dialog";
import {
  announcementLimit,
  audiences,
  categories,
  deliveryStatus,
  type Draft,
  type Preview,
  type HistoryItem,
} from "../announcements";

const initialDraft: Draft = { category: "update", audience: "all", subject: "", body: "" };
const messages: Record<string, string> = {
  changed: "対象者か内容が変わりました。もう一度プレビューしてください。",
  unverified: "テスト送信には確認済みの管理者アドレスが必要です。",
  empty: "配信対象者がいません。",
  blocked: "同じ内容を配信済みか、直近24時間の配信上限を超えています。",
  rejected: "受け付けられませんでした。送信設定や上限を確認してから再試行してください。",
  unknown: "受付結果を確認できません。再送せず、Resend のログを確認してください。",
};
const date = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

export function AnnouncementPanel({ initial }: { initial: HistoryItem[] }) {
  const [draft, setDraft] = useState(initialDraft);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [history, setHistory] = useState(initial);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = !!draft.subject.trim() && !!draft.body.trim() && !busy;
  function change(patch: Partial<Draft>) {
    setDraft({ ...draft, ...patch });
    setPreview(null);
    setMessage("");
  }
  async function request(action: "preview" | "test" | "send") {
    if (!ready || (action === "send" && !preview)) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          draft,
          action,
          confirmation: action === "send" ? preview?.fingerprint : undefined,
        }),
      });
      if (!r.ok) throw new Error();
      if (action === "preview") {
        const result = (await r.json()) as { preview: Preview };
        setPreview(result.preview);
      } else {
        const result = (await r.json()) as { result: string; history: HistoryItem[] };
        setHistory(result.history);
        setPreview(null);
        setMessage(
          result.result === "accepted"
            ? action === "test"
              ? "自分宛てのテスト送信を受け付けました。"
              : "配信を受け付けました。"
            : (messages[result.result] ?? messages.unknown),
        );
        if (action === "send" && result.result === "accepted") setDraft(initialDraft);
      }
    } catch {
      setPreview(null);
      setMessage(action === "preview" ? "プレビューを取得できませんでした。" : messages.unknown);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="announce-title">
      <div className="panel-head">
        <h2 id="announce-title">お知らせメール</h2>
        <p className="muted">
          確認済みのアドレスに1通ずつ送ります。テストを含め、直近24時間で最大{announcementLimit}
          通です。
        </p>
        {import.meta.env.DEV && <p>開発中はローカル受信箱にだけ届きます。</p>}
      </div>
      <div className="contact-form">
        <label className="field">
          <span className="field-label">配信の種類</span>
          <select
            className="field-control"
            value={draft.category}
            disabled={busy}
            onChange={(e) => change({ category: e.target.value as Draft["category"] })}
          >
            <option value="update">アップデート情報（希望者のみ）</option>
            <option value="important">重要なお知らせ（配信設定にかかわらず送信）</option>
          </select>
          <span className="field-hint">
            {draft.category === "update"
              ? "新機能や改善のお知らせに使います。配信停止リンクが自動で付きます。"
              : "障害・メンテナンスなど利用に必要な連絡専用です。新機能の紹介や宣伝には使わないでください。"}
          </span>
        </label>
        <label className="field">
          <span className="field-label">配信対象</span>
          <select
            className="field-control"
            value={draft.audience}
            disabled={busy}
            onChange={(e) => change({ audience: e.target.value as Draft["audience"] })}
          >
            <option value="all">全エディション</option>
            <option value="full">完全版のみ</option>
            <option value="demo">体験版のみ</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">件名（先頭に「【くまもーるん】」が付きます）</span>
          <input
            className="field-control"
            value={draft.subject}
            disabled={busy}
            maxLength={100}
            onChange={(e) => change({ subject: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field-label">本文</span>
          <textarea
            className="field-control"
            rows={7}
            maxLength={5000}
            disabled={busy}
            value={draft.body}
            onChange={(e) => change({ body: e.target.value })}
          />
          <span className="field-hint">{draft.body.length} / 5000文字</span>
        </label>
        <div className="row">
          <Button
            type="button"
            variant="secondary"
            disabled={!ready}
            onClick={() => request("test")}
          >
            自分にテスト送信
          </Button>
          <Button type="button" disabled={!ready} onClick={() => request("preview")}>
            プレビューと件数を確認
          </Button>
        </div>
        {preview && (
          <div className="announcement-preview">
            <h3>{preview.subject}</h3>
            <p className="muted">
              送信元：{preview.from}
              <br />
              返信先：{preview.replyTo}
            </p>
            <p style={{ whiteSpace: "pre-wrap" }}>{preview.text}</p>
            <strong>
              対象 {preview.count} 件 ／ 配信枠 残り {preview.remaining} 通
            </strong>
            {!preview.count ? (
              <p>条件に合う宛先がありません。</p>
            ) : preview.count > preview.remaining ? (
              <p>配信枠が足りないため送れません。対象を絞るか、時間をおいてください。</p>
            ) : (
              <ConfirmDialog
                trigger={
                  <Button type="button" disabled={busy}>
                    配信内容を確認する
                  </Button>
                }
                title={preview.count + "件に配信しますか？"}
                description={
                  categories[draft.category] +
                  "（" +
                  audiences[draft.audience] +
                  "）：「" +
                  preview.subject +
                  "」。送信後は取り消せません。"
                }
                confirmLabel="長押しで配信する"
                hold={{ confirmedLabel: "処理しました" }}
                onConfirm={() => request("send")}
              />
            )}
          </div>
        )}
        <div role="status">{busy ? "処理中…" : message}</div>
      </div>
      <h3>配信履歴（直近15件）</h3>
      {history.length === 0 ? (
        <p className="muted">まだ送信していません。</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>日時</th>
                <th>件名</th>
                <th>種類</th>
                <th>対象</th>
                <th>件数</th>
                <th>状態</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id}>
                  <td>{date.format(row.createdAt)}</td>
                  <td>{row.subject}</td>
                  <td>{categories[row.category as keyof typeof categories]}</td>
                  <td>{audiences[row.audience as keyof typeof audiences]}</td>
                  <td>{row.recipients}</td>
                  <td>{deliveryStatus[row.status as keyof typeof deliveryStatus]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">
        受付済みは到達を保証しません。結果不明の場合は再送せず Resend のログを確認してください。
      </p>
    </section>
  );
}
