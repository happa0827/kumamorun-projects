# Google One Tap の設定

未ログインのトップページで、Google Identity Services が利用できるときに One Tap を表示します。アカウントの自動選択は行いません。表示されない場合でも、従来の Google ログインボタンとパスキーは使えます。

1. Google Cloud コンソールの **Google Auth Platform → クライアント** で、既存のウェブアプリケーション用 OAuth クライアントを開きます。
2. **承認済みの JavaScript 生成元**に `https://kumamorun.byhappa.com` を追加します。ローカルで試す場合は `http://localhost` と実際の生成元（例: `http://localhost:5173`）も追加します。生成元にはパスを付けません。
3. 従来の Google ログインボタンが使う **承認済みのリダイレクト URI**（例: `https://kumamorun.byhappa.com/api/auth/callback/google`）はそのまま残します。One Tap 用のリダイレクト URI は不要です。

アプリの環境変数は既存の `AUTH_GOOGLE_CLIENT_ID` と `AUTH_GOOGLE_CLIENT_SECRET` を使います。両方が設定されている場合だけ、公開クライアント ID をログイン画面に渡します。One Tap で受け取った ID トークンは Better Auth がサーバーで検証し、従来の Google ログインと同じアカウントとセッションを使います。

動作確認は、Google にログイン済みのブラウザでアプリからログアウトして行います。One Tap でログインして既存のアカウントが開くことと、プロンプトを閉じても従来の Google ボタンやパスキーでログインできることを確認してください。ブラウザの設定やユーザーが以前にプロンプトを閉じたことによって、One Tap が表示されない場合があります。

`The given origin is not allowed for the given client ID.` が出たら、ブラウザのアドレスバーにある生成元（スキーム・ホスト・ポート）を、アプリの `AUTH_GOOGLE_CLIENT_ID` が指すクライアントの **承認済みの JavaScript 生成元**と照合してください。`http://localhost:5173` と `http://127.0.0.1:5173` は別の生成元です。ローカルで `http://localhost:5173` を使う場合は、ポートなしの `http://localhost` の登録も確認してください。
