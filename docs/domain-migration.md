# くまもーるんの独自ドメイン移行計画

| 用途 | URL・アドレス | 管理先 |
| --- | --- | --- |
| サイト | https://kumamorun.byhappa.com | Cloudflare Workers Free |
| 全サービス共通の自動通知 | noreply@notify.byhappa.com | Resend |
| 全サービス共通の問い合わせ・手動返信 | support@service.byhappa.com | Purelymail |
| プライベートメール | @byhappa.com | Purelymail |

サイトとメールは別々に切り替える。ルートの既存メール設定は変更しない。
サブドメインごとに送信認証を行うが、受信側が親ドメインの評価も参照する可能性はある。

## 0. Cloudflare アカウント移行（サイトと本番キー登録より先）

- [x] 旧 Worker kumamorun-project のシークレット名8件と接続先を確認。移行元は 4ad545…ceb3、移行先は byhappa.com の 6604eb…0a5c。ログインを変えるだけでは void.lock.json の接続先は変わらない。
- [x] AUTH_GOOGLE_CLIENT_ID、AUTH_GOOGLE_CLIENT_SECRET は手元に保管済み。
- [x] 新 Worker に ADMINS を再登録し、管理者で /admin にアクセスできることを確認。
- [ ] 一般ユーザーでは /admin に入れないことを確認する。
- [x] 新環境の Turnstile ウィジェットを作成済み。GMAIL_REFRESH_TOKEN と GMAIL_SENDER は移さず、RESEND_API_KEY を使う。
- [x] 新 Worker の初回デプロイ後に BETTER_AUTH_SECRET を含む7件のシークレット、新 D1 の ID、毎日 13:00 JST の定期処理を確認。
- [x] 旧 D1 kumamorun-project-db の初回バックアップをリポジトリ外に保存。Void 1.17.1 の db export はローカル用なので、本番には Wrangler の d1 export --remote を使用。
- [x] ローカル SQLite で全21テーブルと移行履歴を確認。元のダンプでは user 作成前の外部キー参照があるため、スキーマを先に作成する検証用コピーでも全行一致と外部キー違反なしを確認。
- [x] 移行先アカウントの一時 D1（APAC）へ復元。再エクスポートでスキーマと管理用を含む23テーブルの全行一致、リモートの外部キー違反0件を確認。一時 D1 は削除済み。最終移行では空の本番 D1 に最新のデータを入れる。
- [x] 新アカウントの APAC に本番用 kumamorun-project-db を作成。void.config.ts でアカウントと DB を指定し、ビルド後の設定で新 D1 が空であることを確認。旧設定はバックアップに保管。
- [x] 本人が void cloudflare status で新アカウントへの接続を確認。空の D1 への復元が終わるまで deploy、db migrate、main への push は行わない。
- [x] 新 Worker のシークレット6件（ADMINS、Google OAuth 2件、Turnstile 2件、RESEND_API_KEY）の登録名を確認。値の検証はデプロイ後の動作試験で行う。
- [x] デプロイ用ワークフローの変更案で新アカウントを指定し、旧シークレットと分離した。
- [x] GitHub Actions に BYHAPPA_CLOUDFLARE_API_TOKEN の登録を確認。旧シークレットは維持。新トークンの権限は初回 CI で検証する。
- [x] Cloudflare API と HTTP 200 で旧 URL https://kumamorun-project.happa-tech.workers.dev/ を確認。旧ローカルキャッシュの名前は使わない。新アカウントの workers.dev サブドメインは kinkytail-20486。
- [ ] バージョンのプレビュー URL が使えない場合は CLOUDFLARE_WORKERS_SUBDOMAIN も設定する。新環境でのデプロイ成功後に旧トークンの利用先を確認して整理する。
- [x] 旧 Worker の workers.dev・プレビュー・定期実行を停止し、旧 URL の HTTP 404 を確認。停止前の設定は旧 D1 のバックアップとともに保管。
- [x] 新 D1 に最終コピー完了。移行後に両側を再エクスポートし、スキーマと管理用を含む23テーブルの全行一致、マイグレーション12件、新 D1 の外部キー違反0件を確認。再インポートしない。
- [x] 新環境で書き込みを再開。新規データがあるため、差分を保全・反映せずに旧 DB に戻さない。

## 1. 共通メールの準備

- [x] service.byhappa.com の所有確認、MX、SPF、DKIM 3件、DMARC、AutoConfig、AutoDiscover の計9件を公開DNSで確認。DMARC は p=reject。
- [ ] Purelymail で service.byhappa.com の DNS 検証を完了して保存する。
- [x] `support@service.byhappa.com` でお問い合わせの受信・返信を確認。
- [ ] 返信メールの差出人と返信先に個人アドレスが出ないことを確認する。
- [x] notify.byhappa.com の Resend 用 DNS を確認。send と rsend の CNAME、DKIM の TXT があり、send の参照先で MX・SPF を確認。
- [ ] Resend で notify.byhappa.com のステータスが Verified になったことを確認する。
- [x] service は個別指定、notify は親のポリシーを継承し、いずれも DMARC は p=reject。
- [x] くまもーるん専用の Resend API キーを発行。秘密情報はリポジトリに残さない。

## 2. サイトの移行

- [x] Google OAuth に https://kumamorun.byhappa.com/api/auth/callback/google を追加し、Turnstile に新ホスト名を追加。旧設定も残す。
- [x] 新 Worker に kumamorun.byhappa.com を追加。HTTPS で /、/contact、/privacy の HTTP 200、Google OAuth 開始時の redirect_uri を確認。Google 側での認証完了は別途検証する。
- [x] 新ドメインで Google ログインとお問い合わせに成功。D1 への保存と Resend の通知受付を確認。
- [ ] 親が発行する子供用リンクを確認する。旧ドメインのセッション・パスキーは引き継げないため、再ログインとパスキー再登録を案内する。
- [ ] パソコン用アプリは本人が接続先を `https://kumamorun.byhappa.com` に変更し、同期を確認する。旧 Worker は停止を維持する。

## 3. アプリのメール切り替え

- [x] env.ts に RESEND_API_KEY、MAIL_FROM、SUPPORT_EMAIL を定義。開発では常にローカル受信箱を使う。Purelymail の認証情報は不要。
- [x] 購入通知は表示名「くまもーるん」で自動通知アドレスから送り、Reply-To はサポート窓口にする。
- [x] 問い合わせは D1 保存後に自動通知アドレスからサポート窓口へ送り、Reply-To は入力された利用者のアドレスにする。
- [x] 新 Worker に RESEND_API_KEY を登録済み。MAIL_FROM と SUPPORT_EMAIL は上表の既定値を使うため登録不要。
- [x] void.config.ts と void.lock.json の routes、D1、アカウントを公開設定と照合済み。main への push で本番デプロイされる。
- [ ] 購入通知は次回の購入時に実メールの到達、送信元、返信先を確認する。自動テストでは宛先と Reply-To を検証済み。
- [x] Gmail 送信専用コードを削除。Google ログイン用 OAuth 設定は維持。
- [ ] 安定後に旧環境の Gmail 送信専用の秘密情報を整理する。
