import { useEffect, useState } from "react";
import { errorText } from "./api/client";
import { fetchMe, logoutThisTab } from "./api/auth";
import { fetchVault } from "./api/vault";
import { loadSession } from "./session";
import type { KdfDescriptor, RemoteVault } from "./types";
import { AuthScreen } from "./ui/AuthScreen";
import { RecoveryScreen } from "./ui/RecoveryScreen";
import { SetupScreen } from "./ui/SetupScreen";
import { UnlockScreen } from "./ui/UnlockScreen";
import { VaultScreen } from "./ui/VaultScreen";
import type { OpenVault } from "./vault/open-vault";

type Phase =
  | { kind: "boot" }
  | { kind: "offline"; message: string }
  | { kind: "auth" }
  | { kind: "unlock"; email: string; kdf: KdfDescriptor; remote: RemoteVault; notice?: string }
  | { kind: "setup"; email: string; kdf: KdfDescriptor }
  | { kind: "recovery"; email: string; recoveryKey: string; open: OpenVault }
  | { kind: "vault"; email: string; open: OpenVault };

export function App() {
  const [phase, setPhase] = useState<Phase>({ kind: "boot" });

  async function enterAccount() {
    const user = await fetchMe();
    const remote = await fetchVault();
    if (!remote) {
      setPhase({ kind: "setup", email: user.email, kdf: user.kdf });
      return;
    }
    setPhase({ kind: "unlock", email: user.email, kdf: user.kdf, remote });
  }

  async function boot() {
    if (!loadSession()) {
      setPhase({ kind: "auth" });
      return;
    }
    try {
      await enterAccount();
    } catch (err) {
      if (!loadSession()) {
        setPhase({ kind: "auth" });
        return;
      }
      setPhase({ kind: "offline", message: errorText(err, "Could not reach the API.") });
    }
  }

  useEffect(() => {
    void boot();
  }, []);

  async function logout() {
    await logoutThisTab();
    setPhase({ kind: "auth" });
  }

  async function lock(notice?: string) {
    if (phase.kind !== "vault" && phase.kind !== "recovery") return;
    try {
      const user = await fetchMe();
      const remote = await fetchVault();
      if (!remote) {
        setPhase({ kind: "setup", email: user.email, kdf: user.kdf });
        return;
      }
      setPhase({ kind: "unlock", email: user.email, kdf: user.kdf, remote, notice });
    } catch (err) {
      if (!loadSession()) {
        setPhase({ kind: "auth" });
        return;
      }
      setPhase({ kind: "offline", message: errorText(err, "Could not lock the vault.") });
    }
  }

  if (phase.kind === "boot") {
    return (
      <div className="app">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  if (phase.kind === "offline") {
    return (
      <div className="app">
        <div className="card stack">
          <h1>VaultHarbor</h1>
          <div className="error" role="alert">{phase.message}</div>
          <button type="button" className="primary" onClick={() => void boot()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (phase.kind === "auth") {
    return (
      <AuthScreen
        onSignedIn={async () => {
          try {
            await enterAccount();
          } catch (err) {
            if (!loadSession()) {
              setPhase({ kind: "auth" });
              return;
            }
            setPhase({ kind: "offline", message: errorText(err, "Could not open the vault.") });
          }
        }}
      />
    );
  }

  if (phase.kind === "setup") {
    return (
      <SetupScreen
        email={phase.email}
        kdf={phase.kdf}
        onLogout={logout}
        onCreated={(open, recoveryKey) =>
          setPhase({ kind: "recovery", email: phase.email, recoveryKey, open })
        }
      />
    );
  }

  if (phase.kind === "recovery") {
    return (
      <RecoveryScreen
        email={phase.email}
        recoveryKey={phase.recoveryKey}
        onLogout={logout}
        onContinue={() => setPhase({ kind: "vault", email: phase.email, open: phase.open })}
      />
    );
  }

  if (phase.kind === "unlock") {
    return (
      <UnlockScreen
        email={phase.email}
        kdf={phase.kdf}
        remote={phase.remote}
        notice={phase.notice}
        onLogout={logout}
        onUnlocked={(open) => setPhase({ kind: "vault", email: phase.email, open })}
      />
    );
  }

  return (
    <VaultScreen
      email={phase.email}
      open={phase.open}
      onOpen={(open) => setPhase({ kind: "vault", email: phase.email, open })}
      onLock={lock}
      onLogout={logout}
    />
  );
}
