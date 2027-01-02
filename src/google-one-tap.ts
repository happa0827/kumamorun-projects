type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    auto_select: boolean;
    use_fedcm_for_prompt: boolean;
  }): void;
  prompt(): void;
  cancel(): void;
};

function googleIdentity() {
  return (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;
}

let loading: Promise<void> | undefined;

function loadGoogleIdentity() {
  if (googleIdentity()) return Promise.resolve();
  return (loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("Google Identity Services could not be loaded"));
    };
    document.head.appendChild(script);
  }).catch(() => {
    loading = undefined;
  }));
}

/** FedCM が通知を返さなくても待ち続けず、ページを離れたらプロンプトを止める。 */
export function showGoogleOneTap(clientId: string, onCredential: (credential: string) => void) {
  let active = true;
  let prompted: GoogleIdentity | undefined;
  void loadGoogleIdentity()
    .then(() => {
      if (!active) return;
      const identity = googleIdentity();
      if (!identity) return;
      identity.initialize({
        client_id: clientId,
        auto_select: false,
        use_fedcm_for_prompt: true,
        callback: ({ credential }) => {
          if (!active || !credential) return;
          active = false;
          onCredential(credential);
        },
      });
      prompted = identity;
      identity.prompt();
    })
    .catch(() => {
      // SDK やブラウザが One Tap を使えなくても、通常のログインボタンは使える。
    });

  return () => {
    active = false;
    prompted?.cancel();
  };
}
