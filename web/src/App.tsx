import { useEffect, useRef, useState } from "react";
import { errorText } from "./api/client";
import { fetchMe, logoutThisTab } from "./api/auth";
import { fetchVault } from "./api/vault";
import { loadSession } from "./session";
import type { KdfDescriptor, RemoteVault } from "./types";
import { AuthScreen } from "./ui/AuthScreen";
import { Button } from "./ui/Button";
import { FocusedScreen } from "./ui/FocusedScreen";
import { RecoveryScreen } from "./ui/RecoveryScreen";
import { SetupScreen } from "./ui/SetupScreen";
import { Skeleton } from "./ui/Skeleton";
import { UnlockScreen } from "./ui/UnlockScreen";
import { VaultScreen } from "./ui/VaultScreen";
import type { OpenVault } from "./vault/open-vault";

type Phase =
  | { kind: "boot" }
  | { kind: "offline"; message: string }
  | { kind: "auth"; notice?: string }
  | { kind: "unlock"; email: string; kdf: KdfDescriptor; remote: RemoteVault; notice?: string }
  | { kind: "setup"; email: string; kdf: KdfDescriptor }
  | { kind: "recovery"; email: string; recoveryKey: string; open: OpenVault }
  | { kind: "locking"; email: string; notice?: string }
  | { kind: "vault"; email: string; open: OpenVault; session: number };

const SIGN_OUT_IDLE_MS = 15 * 60 * 1000;

export function App() {
  const [phase, setPhase] = useState<Phase>({ kind: "boot" });
  const sessionRef = useRef(0);
  const logoutRef = useRef<(notice?: string) => Promise<void>>(async () => {});

  function showVault(email: string, open: OpenVault) {
    setPhase({ kind: "vault", email, open, session: sessionRef.current });
  }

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

  async function logout(notice?: string) {
    sessionRef.current += 1;
    const generation = sessionRef.current;
    await logoutThisTab();
    if (sessionRef.current !== generation) return;
    setPhase(notice ? { kind: "auth", notice } : { kind: "auth" });
  }
  logoutRef.current = logout;

  async function lock(notice?: string) {
    sessionRef.current += 1;
    const generation = sessionRef.current;
    let locking = false;
    setPhase((current) => {
      if (current.kind !== "vault" && current.kind !== "recovery") return current;
      locking = true;
      return { kind: "locking", email: current.email, notice };
    });
    if (!locking) return;
    try {
      const user = await fetchMe();
      const remote = await fetchVault();
      if (sessionRef.current !== generation) return;
      if (!remote) {
        setPhase({ kind: "setup", email: user.email, kdf: user.kdf });
        return;
      }
      setPhase({ kind: "unlock", email: user.email, kdf: user.kdf, remote, notice });
    } catch (err) {
      if (sessionRef.current !== generation) return;
      if (!loadSession()) {
        setPhase({ kind: "auth" });
        return;
      }
      setPhase({ kind: "offline", message: errorText(err, "Could not lock the vault.") });
    }
  }

  const idleSignOut =
    phase.kind === "vault" ||
    phase.kind === "locking" ||
    phase.kind === "unlock" ||
    phase.kind === "setup";

  useEffect(() => {
    if (!idleSignOut) return;
    let timer = window.setTimeout(() => {
      void logoutRef.current("Signed out after inactivity.");
    }, SIGN_OUT_IDLE_MS);

    function onActivity() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void logoutRef.current("Signed out after inactivity.");
      }, SIGN_OUT_IDLE_MS);
    }

    window.addEventListener("keydown", onActivity);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("input", onActivity);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("input", onActivity);
    };
  }, [idleSignOut]);

  if (phase.kind === "locking") {
    return (
      <FocusedScreen title="Locking" description="The vault is being locked on this page.">
        <p className="muted" role="status">
          Locking…
        </p>
        <Skeleton />
      </FocusedScreen>
    );
  }

  if (phase.kind === "boot") {
    return (
      <FocusedScreen title="VaultHarbor" description="Loading your vault.">
        <p className="muted" role="status">
          Loading…
        </p>
        <Skeleton variant="list" />
      </FocusedScreen>
    );
  }

  if (phase.kind === "offline") {
    return (
      <FocusedScreen title="VaultHarbor" description="The vault could not be reached.">
        <div className="stack">
          <div className="error" role="alert">
            {phase.message}
          </div>
          <Button variant="primary" size="lg" onClick={() => void boot()}>
            Try again
          </Button>
        </div>
      </FocusedScreen>
    );
  }

  if (phase.kind === "auth") {
    return (
      <AuthScreen
        notice={phase.notice}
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
        onContinue={() => showVault(phase.email, phase.open)}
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
        onUnlocked={(open) => showVault(phase.email, open)}
      />
    );
  }

  const vaultSession = phase.session;
  return (
    <VaultScreen
      email={phase.email}
      open={phase.open}
      onOpen={(open) =>
        setPhase((current) =>
          current.kind === "vault" && current.session === vaultSession
            ? { kind: "vault", email: current.email, open, session: current.session }
            : current
        )
      }
      onLock={async (notice) => {
        if (sessionRef.current !== vaultSession) return;
        await lock(notice);
      }}
      onLogout={logout}
      onRecoveryKey={(open, recoveryKey) => {
        if (sessionRef.current !== vaultSession) return;
        setPhase({ kind: "recovery", email: phase.email, recoveryKey, open });
      }}
    />
  );
}
