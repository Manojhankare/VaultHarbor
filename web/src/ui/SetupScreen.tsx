import { useState } from "react";
import { ApiError, errorText } from "../api/client";
import { passwordValidationError } from "../password";
import type { KdfDescriptor } from "../types";
import { createNewVault, type OpenVault } from "../vault/open-vault";

type Props = {
  email: string;
  kdf: KdfDescriptor;
  onCreated: (open: OpenVault, recoveryKey: string) => void;
  onLogout: () => Promise<void>;
};

export function SetupScreen({ email, kdf, onCreated, onLogout }: Props) {
  const [masterPassword, setMasterPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unsupported = kdf.algorithm !== "pbkdf2-sha256";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const rule = passwordValidationError(masterPassword);
    if (rule) {
      setError(rule);
      return;
    }
    if (masterPassword !== confirm) {
      setError("Master passwords do not match.");
      return;
    }
    setBusy(true);
    setError(null);
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const created = await createNewVault(masterPassword, kdf);
      onCreated(created.open, created.recoveryKey);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VAULT_REVISION_CONFLICT") {
        setError("A vault already exists. Sign out and sign in again to unlock it.");
        return;
      }
      setError(errorText(err, "Could not create the vault."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Create vault</h1>
          <p className="muted">{email}</p>
        </div>
        <button type="button" className="ghost" onClick={() => void onLogout()}>
          Log out
        </button>
      </header>
      {unsupported ? (
        <div className="card">
          <p>This account uses a key derivation this site cannot set up. Open the extension.</p>
        </div>
      ) : (
        <form className="card stack" onSubmit={(event) => void submit(event)} autoComplete="off">
          <p className="muted">
            Choose a master password for this vault. It encrypts your logins in this browser and is never sent to the server.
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
          <label>
            Confirm master password
            <input
              type="password"
              autoComplete="off"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
            />
          </label>
          <ul className="rules">
            <li>At least 12 characters</li>
            <li>Uppercase, lowercase, a digit, and a special character</li>
          </ul>
          {error ? <div className="error" role="alert">{error}</div> : null}
          <button className="primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Creating vault…" : "Create vault"}
          </button>
        </form>
      )}
    </div>
  );
}
