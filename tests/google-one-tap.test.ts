import { afterEach, expect, test, vi } from "vite-plus/test";
import { showGoogleOneTap } from "../src/google-one-tap";

function googleSdk() {
  const initialize =
    vi.fn<(options: { callback: (response: { credential: string }) => void }) => void>();
  const id = { initialize, prompt: vi.fn(), cancel: vi.fn() };
  return { accounts: { id } };
}

afterEach(() => vi.unstubAllGlobals());

test("アカウントを自動選択せず、Google の応答を一度だけ渡す", async () => {
  const google = googleSdk();
  vi.stubGlobal("window", { google });
  const accept = vi.fn();
  const stop = showGoogleOneTap("public-client-id", accept);
  await Promise.resolve();

  const { initialize, prompt } = google.accounts.id;
  expect(initialize).toHaveBeenCalledWith({
    client_id: "public-client-id",
    auto_select: false,
    use_fedcm_for_prompt: true,
    callback: expect.any(Function),
  });
  expect(prompt).toHaveBeenCalledOnce();
  const { callback } = initialize.mock.calls[0][0];
  callback({ credential: "" });
  callback({ credential: "id-token" });
  callback({ credential: "duplicate" });
  stop();
  expect(accept.mock.calls).toEqual([["id-token"]]);
});

test("停止したプロンプトから遅れて届いた応答を無視する", async () => {
  const google = googleSdk();
  vi.stubGlobal("window", { google });
  const accept = vi.fn();
  const stop = showGoogleOneTap("public-client-id", accept);
  await Promise.resolve();
  stop();

  const { initialize, cancel } = google.accounts.id;
  expect(cancel).toHaveBeenCalledOnce();
  initialize.mock.calls[0][0].callback({ credential: "late-token" });
  expect(accept).not.toHaveBeenCalled();
});

test("SDK の読み込み中に停止したプロンプトは表示せず、再マウント時は読み込みを共有する", async () => {
  const google = googleSdk();
  const browser: { google?: typeof google } = {};
  const script = { onload: () => {} };
  const appendChild = vi.fn();
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", { createElement: () => script, head: { appendChild } });
  showGoogleOneTap("public-client-id", vi.fn())();
  const stop = showGoogleOneTap("public-client-id", vi.fn());

  expect(appendChild).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ src: "https://accounts.google.com/gsi/client", async: true }),
  );
  browser.google = google;
  script.onload();
  await vi.waitFor(() => expect(google.accounts.id.prompt).toHaveBeenCalledOnce());
  stop();
});
