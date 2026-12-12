import { useState } from "react";
import { errorText } from "../api/client";
import { loginAccount, registerAccount } from "../api/auth";
import { passwordValidationError } from "../password";

type Props = {
  onSignedIn: () => Promise<void>;
};

export function AuthScreen({ onSignedIn }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "register") {
      const rule = passwordValidationError(password);
      if (rule) {
        setError(rule);
        return;
      }
      if (password !== confirm) {
        setError("Passwords do not match.");
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "register") {
        await registerAccount(email.trim(), password);
      }
      await loginAccount(email.trim(), password);
      await onSignedIn();
    } catch (err) {
      setError(errorText(err, "Could not sign in."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>VaultHarbor</h1>
          <p className="muted">Sign in to view your vault in this browser.</p>
        </div>
      </header>
      <form className="card stack" onSubmit={(event) => void submit(event)}>
        <div className="row">
          <button
            type="button"
            className={mode === "login" ? "primary" : "ghost"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "register" ? "primary" : "ghost"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
          >
            Create account
          </button>
        </div>
        <p className="muted">
          This is your account password. The master password is a second step and stays in this browser.
          A new tab starts signed out.
        </p>
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            spellCheck={false}
          />
        </label>
        <label>
          Account password
          <input
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {mode === "register" ? (
          <>
            <label>
              Confirm account password
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                required
              />
            </label>
            <ul className="rules">
              <li>At least 12 characters</li>
              <li>Uppercase, lowercase, a digit, and a special character</li>
            </ul>
          </>
        ) : null}
        {error ? <div className="error" role="alert">{error}</div> : null}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
