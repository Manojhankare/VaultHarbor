import { useState } from "react";
import { ApiError, errorText } from "../api/client";
import { passwordValidationError } from "../password";
import type { KdfDescriptor } from "../types";
import { createNewVault, type OpenVault } from "../vault/open-vault";
import { Button } from "./Button";
import { FocusedScreen } from "./FocusedScreen";
import { TextField } from "./TextField";

type Props = {
  email: string;
  kdf: KdfDescriptor;
  onCreated: (open: OpenVault, recoveryKey: string) => void;
  onLogout: () => Promise<void>;
};

export function SetupScreen({ email, kdf, onCreated, onLogout }: Props) {
  const [masterPassword, setMasterPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
    <FocusedScreen
      title="Create vault"
      meta={email}
      description="Choose a master password for this vault. It encrypts your logins in this browser and is never sent to the server."
      onLogout={onLogout}
    >
      {unsupported ? (
        <p>This account uses a key derivation this site cannot set up. Open the extension.</p>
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
          <TextField
            label="Confirm master password"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={confirm}
            onChange={setConfirm}
            revealed={showConfirm}
            onToggleReveal={() => setShowConfirm((value) => !value)}
            required
          />
          <ul className="rules">
            <li>At least 12 characters</li>
            <li>Uppercase, lowercase, a digit, and a special character</li>
          </ul>
          {error ? (
            <div className="error" role="alert">
              {error}
            </div>
          ) : null}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={busy}
            loadingLabel="Creating vault…"
            aria-busy={busy}
          >
            Create vault
          </Button>
        </form>
      )}
    </FocusedScreen>
  );
}
