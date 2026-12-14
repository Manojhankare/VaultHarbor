import { useState } from "react";
import { errorText } from "../api/client";
import type { KdfDescriptor, RemoteVault } from "../types";
import { unlockExisting, type OpenVault } from "../vault/open-vault";

type Props = {
  email: string;
  kdf: KdfDescriptor;
  remote: RemoteVault;
  notice?: string;
  onUnlocked: (open: OpenVault) => void;
  onLogout: () => Promise<void>;
};

export function UnlockScreen({ email, kdf, remote, notice, onUnlocked, onLogout }: Props) {
  const [masterPassword, setMasterPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unsupported = kdf.algorithm !== "pbkdf2-sha256" || !remote.wrapped_vault_key;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const open = await unlockExisting(masterPassword, kdf, remote);
      onUnlocked(open);
    } catch (err) {
      setError(errorText(err, "Could not unlock."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Unlock vault</h1>
          <p className="muted">{email}</p>
        </div>
        <button type="button" className="ghost" onClick={() => void onLogout()}>
          Log out
        </button>
      </header>
      {unsupported ? (
        <div className="card">
          <p>
            {kdf.algorithm !== "pbkdf2-sha256"
              ? "This account uses a key derivation this site cannot unlock. Open the vault in the extension."
              : "This vault has no wrapped key. Open it in the extension."}
          </p>
        </div>
      ) : (
        <form className="card stack" onSubmit={(event) => void submit(event)} autoComplete="off">
          <p className="muted">
            Enter the master password. This is not the account password you used to sign in. It is not sent to the server.
          </p>
          <label>
            Master password
            <input
              type="password"
              autoComplete="off"
              value={masterPassword}
              onChange={(event) => setMasterPassword(event.target.value)}
              required
            />
          </label>
          {notice && !busy && !error ? <div className="notice">{notice}</div> : null}
          {error ? <div className="error" role="alert">{error}</div> : null}
          <button className="primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        </form>
      )}
    </div>
  );
}
