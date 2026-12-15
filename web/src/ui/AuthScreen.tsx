import { useState } from "react";
import { errorText } from "../api/client";
import { loginAccount, registerAccount } from "../api/auth";
import { passwordValidationError } from "../password";
import { Button } from "./Button";
import { FocusedScreen } from "./FocusedScreen";
import { TextField } from "./TextField";

type Props = {
  notice?: string;
  onSignedIn: () => Promise<void>;
};

export function AuthScreen({ notice, onSignedIn }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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

  function switchMode(next: "login" | "register") {
    setMode(next);
    setError(null);
    setShowPassword(false);
    setShowConfirm(false);
  }

  return (
    <FocusedScreen
      title={mode === "register" ? "Create account" : "Sign in"}
      description="This is your account password. The master password is a second step and stays in this browser. A new tab starts signed out."
    >
      <form className="stack" onSubmit={(event) => void submit(event)}>
        {notice ? <div className="notice">{notice}</div> : null}
        <div className="row">
          <Button variant={mode === "login" ? "primary" : "ghost"} onClick={() => switchMode("login")}>
            Sign in
          </Button>
          <Button variant={mode === "register" ? "primary" : "ghost"} onClick={() => switchMode("register")}>
            Create account
          </Button>
        </div>
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
          required
          spellCheck={false}
        />
        <TextField
          label="Account password"
          type="password"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          value={password}
          onChange={setPassword}
          revealed={showPassword}
          onToggleReveal={() => setShowPassword((value) => !value)}
          required
          spellCheck={false}
        />
        {mode === "register" ? (
          <>
            <TextField
              label="Confirm account password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={setConfirm}
              revealed={showConfirm}
              onToggleReveal={() => setShowConfirm((value) => !value)}
              required
              spellCheck={false}
            />
            <ul className="rules">
              <li>At least 12 characters</li>
              <li>Uppercase, lowercase, a digit, and a special character</li>
            </ul>
          </>
        ) : null}
        {error ? (
          <div className="error" role="alert">
            {error}
          </div>
        ) : null}
        <Button type="submit" variant="primary" size="lg" loading={busy} loadingLabel="Working…">
          {mode === "register" ? "Create account" : "Sign in"}
        </Button>
      </form>
    </FocusedScreen>
  );
}
