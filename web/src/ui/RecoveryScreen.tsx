import { useEffect, useState } from "react";
import { scheduleClipboardOverwrite } from "../clipboard";
import { Button } from "./Button";
import { FocusedScreen } from "./FocusedScreen";
import { Toast } from "./Toast";

type Props = {
  email: string;
  recoveryKey: string;
  onContinue: () => void;
  onLogout: () => Promise<void>;
};

export function RecoveryScreen({ email, recoveryKey, onContinue, onLogout }: Props) {
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"success" | "danger">("success");
  const [concealed, setConcealed] = useState(document.hidden);

  useEffect(() => {
    function onVisibility() {
      setConcealed(document.hidden);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setToastTone("success");
      setToast("Copied.");
      scheduleClipboardOverwrite();
    } catch {
      setToastTone("danger");
      setToast("Select the key and copy it manually.");
    }
  }

  return (
    <FocusedScreen
      title="Save your recovery key"
      meta={email}
      description="This key can reset your master password. This site will not show it again. Store it somewhere offline."
      onLogout={onLogout}
    >
      <div className="stack">
        {concealed ? (
          <p className="muted">Hidden while this tab is in the background.</p>
        ) : (
          <div className="recovery">{recoveryKey}</div>
        )}
        <div className="row">
          <Button variant="outline" onClick={() => void copyKey()}>
            Copy key
          </Button>
        </div>
        <label className="check">
          <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
          I saved this recovery key
        </label>
        <Button variant="primary" size="lg" disabled={!saved} onClick={onContinue}>
          Continue to vault
        </Button>
      </div>
      <Toast message={toast} tone={toastTone} />
    </FocusedScreen>
  );
}
