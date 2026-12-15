import { useState } from "react";
import { errorText } from "../api/client";
import type { KdfDescriptor, RemoteVault } from "../types";
import { unlockExisting, type OpenVault } from "../vault/open-vault";
import { Button } from "./Button";
import { FocusedScreen } from "./FocusedScreen";
import { TextField } from "./TextField";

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
  const [showPassword, setShowPassword] = useState(false);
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
    <FocusedScreen
      title="Unlock vault"
      meta={email}
      description="Enter the master password. This is not the account password you used to sign in. It is not sent to the server."
      onLogout={onLogout}
    >
      {unsupported ? (
        <p>
          {kdf.algorithm !== "pbkdf2-sha256"
            ? "This account uses a key derivation this site cannot unlock. Open the vault in the extension."
            : "This vault has no wrapped key. Open it in the extension."}
        </p>
      ) : (
        <form className="stack" onSubmit={(event) => void submit(event)} autoComplete="off">
          <TextField
            label="Master password"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={masterPassword}
            onChange={setMasterPassword}
            revealed={showPassword}
            onToggleReveal={() => setShowPassword((value) => !value)}
            required
          />
          {notice && !busy && !error ? <div className="notice">{notice}</div> : null}
          {error ? (
            <div className="error" role="alert">
              {error}
            </div>
          ) : null}
          <Button type="submit" variant="primary" size="lg" loading={busy} loadingLabel="Unlocking…" aria-busy={busy}>
            Unlock
          </Button>
        </form>
      )}
    </FocusedScreen>
  );
}
