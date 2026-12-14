import { useEffect, useState } from "react";
import { scheduleClipboardOverwrite } from "../clipboard";

type Props = {
  email: string;
  recoveryKey: string;
  onContinue: () => void;
  onLogout: () => Promise<void>;
};

export function RecoveryScreen({ email, recoveryKey, onContinue, onLogout }: Props) {
  const [saved, setSaved] = useState(false);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const [concealed, setConcealed] = useState(document.hidden);

  useEffect(() => {
    function onVisibility() {
      setConcealed(document.hidden);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopyNote("Copied.");
      scheduleClipboardOverwrite();
    } catch {
      setCopyNote("Select the key and copy it manually.");
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Save your recovery key</h1>
          <p className="muted">{email}</p>
        </div>
        <button type="button" className="ghost" onClick={() => void onLogout()}>
          Log out
        </button>
      </header>
      <div className="card stack">
        <p>
          This key can reset your master password. This site will not show it again. Store it somewhere offline.
        </p>
        {concealed ? (
          <p className="muted">Hidden while this tab is in the background.</p>
        ) : (
          <div className="recovery">{recoveryKey}</div>
        )}
        <div className="row">
          <button type="button" className="ghost" onClick={() => void copyKey()}>
            Copy key
          </button>
          {copyNote ? <span className="muted">{copyNote}</span> : null}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          I saved this recovery key
        </label>
        <button type="button" className="primary" disabled={!saved} onClick={onContinue}>
          Continue to vault
        </button>
      </div>
    </div>
  );
}
