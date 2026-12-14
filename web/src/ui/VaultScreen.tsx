import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, errorText } from "../api/client";
import { fetchVault } from "../api/vault";
import { scheduleClipboardOverwrite } from "../clipboard";
import {
  activeLogins,
  addLogin,
  otherActiveItems,
  textField,
  tombstoneItem,
  updateLogin,
} from "../vault/codec";
import { reloadDocument, saveDocument, type OpenVault } from "../vault/open-vault";
import type { VaultItem } from "../types";

type Draft = {
  source: VaultItem | null;
  name: string;
  username: string;
  password: string;
  uri: string;
  notes: string;
};

type Props = {
  email: string;
  open: OpenVault;
  onOpen: (open: OpenVault) => void;
  onLock: (notice?: string) => Promise<void>;
  onLogout: () => Promise<void>;
};

function draftFrom(item: VaultItem | null): Draft {
  if (!item) {
    return { source: null, name: "", username: "", password: "", uri: "", notes: "" };
  }
  return {
    source: item,
    name: textField(item, "name"),
    username: textField(item, "username"),
    password: textField(item, "password"),
    uri: textField(item, "uri"),
    notes: textField(item, "notes"),
  };
}

export function VaultScreen({ email, open, onOpen, onLock, onLogout }: Props) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const saving = useRef(false);
  const onLockRef = useRef(onLock);
  onLockRef.current = onLock;

  useEffect(() => {
    const idleMs = 5 * 60 * 1000;
    const hiddenMs = 60 * 1000;
    let hiddenTimer: number | undefined;

    function lockNow() {
      void onLockRef.current("Locked after inactivity. Unsaved edits were discarded.");
    }

    let idleTimer = window.setTimeout(lockNow, idleMs);

    function onActivity() {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(lockNow, idleMs);
    }

    function onVisibility() {
      window.clearTimeout(hiddenTimer);
      hiddenTimer = undefined;
      if (!document.hidden) return;
      hiddenTimer = window.setTimeout(lockNow, hiddenMs);
    }

    window.addEventListener("keydown", onActivity);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("input", onActivity);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(idleTimer);
      window.clearTimeout(hiddenTimer);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("input", onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!showPassword) return;
    const timer = window.setTimeout(() => setShowPassword(false), 30_000);
    return () => window.clearTimeout(timer);
  }, [showPassword]);

  const logins = useMemo(
    () => activeLogins(open.document.items, query),
    [open.document.items, query]
  );
  const others = useMemo(() => otherActiveItems(open.document.items), [open.document.items]);
  const hasLogins = activeLogins(open.document.items, "").length > 0;

  async function copyValue(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      if (label === "password") scheduleClipboardOverwrite();
    } catch {
      setCopied("copy-failed");
    }
    window.setTimeout(() => setCopied(null), 1500);
  }

  function isDirty(value: Draft): boolean {
    const base = draftFrom(value.source);
    return (
      base.name !== value.name ||
      base.username !== value.username ||
      base.password !== value.password ||
      base.uri !== value.uri ||
      base.notes !== value.notes
    );
  }

  function openDraft(next: Draft | null) {
    if (draft && isDirty(draft) && !window.confirm("Discard the unsaved login?")) return;
    setDraft(next);
    setConfirmDelete(false);
    setShowPassword(false);
    setError(null);
  }

  async function persist(nextItemsDocument: OpenVault["document"]) {
    if (saving.current || open.conflict) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveDocument(open, nextItemsDocument);
      onOpen(saved);
      setDraft(null);
      setConfirmDelete(false);
      setShowPassword(false);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VAULT_REVISION_CONFLICT") {
        onOpen({ ...open, conflict: true });
        setError(errorText(err, "Reload the vault before saving."));
        return;
      }
      const message = errorText(err, "Could not save.");
      if (message.includes("vault key changed")) {
        await onLock(message);
        return;
      }
      setError(message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function reload() {
    setBusy(true);
    setError(null);
    try {
      const remote = await fetchVault();
      if (!remote) {
        setError("The vault is no longer on the server.");
        return;
      }
      const next = await reloadDocument(open, remote);
      onOpen(next);
      setDraft(null);
      setConfirmDelete(false);
    } catch (err) {
      const message = errorText(err, "Could not reload.");
      if (message.includes("vault key changed") || message.includes("wrapped key")) {
        await onLock(message);
        return;
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  function saveDraft(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) {
      setError("Name is required.");
      return;
    }
    const fields = {
      name: draft.name.trim(),
      username: draft.username,
      password: draft.password,
      uri: draft.uri.trim(),
      notes: draft.notes,
    };
    const next = draft.source
      ? updateLogin(open.document, draft.source, fields)
      : addLogin(open.document, fields);
    void persist(next);
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Vault</h1>
          <p className="muted">{email}</p>
        </div>
        <div className="row">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              if (draft && isDirty(draft) && !window.confirm("Lock and discard unsaved changes?")) return;
              void onLock();
            }}
          >
            Lock
          </button>
          <button type="button" className="ghost" onClick={() => void onLogout()}>
            Log out
          </button>
        </div>
      </header>

      {open.conflict ? (
        <div className="error banner" role="alert">
          <p>This vault changed somewhere else. Reload before saving. Reload discards the edit on this page.</p>
          <button type="button" className="ghost" onClick={() => void reload()} disabled={busy}>
            Reload vault
          </button>
        </div>
      ) : null}

      <div className="layout">
        <section className="card">
          <label>
            Search
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, username, or URL"
            />
          </label>
          <div className="row row-space">
            <button
              type="button"
              className="primary"
              onClick={() => openDraft(draftFrom(null))}
            >
              Add login
            </button>
          </div>
          {logins.length === 0 ? (
            <p className="muted">{hasLogins ? "No logins match that search." : "No logins yet."}</p>
          ) : (
            <ul className="list">
              {logins.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={draft?.source?.id === item.id ? "item-active" : "item"}
                    onClick={() => openDraft(draftFrom(item))}
                  >
                    <strong>{textField(item, "name") || "Untitled"}</strong>
                    <span className="muted">
                      {textField(item, "username") || "No username"}
                      {textField(item, "uri") ? ` · ${textField(item, "uri")}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {others.length > 0 ? (
            <div className="other">
              <h2>Other items</h2>
              <p className="muted">Shown here so they stay in the vault. Edit them in the extension.</p>
              <ul className="list">
                {others.map((item) => (
                  <li key={item.id}>
                    <strong>{textField(item, "name") || "Untitled"}</strong>
                    <span className="muted">{item.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section className="card">
          {draft ? (
            <form className="stack" onSubmit={saveDraft} autoComplete="off">
              <h2>{draft.source ? "Edit login" : "New login"}</h2>
              <label>
                Name
                <input
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  required
                />
              </label>
              <label>
                Username
                <input
                  value={draft.username}
                  onChange={(event) => setDraft({ ...draft, username: event.target.value })}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <div className="row">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => void copyValue("username", draft.username)}
                  disabled={!draft.username}
                >
                  Copy username
                </button>
              </div>
              <label>
                Password
                <span className="secret">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={draft.password}
                    onChange={(event) => setDraft({ ...draft, password: event.target.value })}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="button" className="ghost" onClick={() => setShowPassword((value) => !value)}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </span>
              </label>
              <div className="row">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => void copyValue("password", draft.password)}
                  disabled={!draft.password}
                >
                  Copy password
                </button>
                {copied === "username" || copied === "password" ? <span className="muted">Copied.</span> : null}
                {copied === "copy-failed" ? <span className="muted">Select the value and copy it.</span> : null}
              </div>
              <label>
                URL
                <input
                  value={draft.uri}
                  onChange={(event) => setDraft({ ...draft, uri: event.target.value })}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label>
                Notes
                <textarea
                  value={draft.notes}
                  onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                />
              </label>
              {error ? <div className="error" role="alert">{error}</div> : null}
              <div className="row">
                <button className="primary" type="submit" disabled={busy || open.conflict}>
                  {busy ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setDraft(null);
                    setConfirmDelete(false);
                    setError(null);
                  }}
                >
                  Cancel
                </button>
              </div>
              {draft.source ? (
                confirmDelete ? (
                  <div className="notice">
                    <p>Delete this login? It moves to the trash the extension already uses.</p>
                    <div className="row">
                      <button
                        type="button"
                        className="danger"
                        disabled={busy || open.conflict}
                        onClick={() => void persist(tombstoneItem(open.document, draft.source!.id))}
                      >
                        Confirm delete
                      </button>
                      <button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>
                        Keep
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>
                    Delete
                  </button>
                )
              ) : null}
            </form>
          ) : (
            <p className="muted">Select a login, or add one. Passwords stay hidden until you choose Show.</p>
          )}
        </section>
      </div>
    </div>
  );
}
