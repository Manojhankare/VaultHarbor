import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { ApiError, errorText } from "../api/client";
import { fetchVault } from "../api/vault";
import { scheduleClipboardOverwrite } from "../clipboard";
import {
  activeLogins,
  addLogin,
  otherActiveItems,
  isDeleted,
  textField,
  tombstoneItem,
  updateLogin,
} from "../vault/codec";
import { reloadDocument, saveDocument, type OpenVault } from "../vault/open-vault";
import type { VaultItem } from "../types";
import { Button } from "./Button";
import { Card } from "./Card";
import { Dialog } from "./Dialog";
import { EmptyState } from "./EmptyState";
import { displayUri, formatUpdated, loginCountLabel } from "./format";
import { TextArea, TextField } from "./TextField";
import { Toast } from "./Toast";
import { VaultShell } from "./VaultShell";

type Draft = {
  source: VaultItem | null;
  name: string;
  username: string;
  password: string;
  uri: string;
  notes: string;
};

type Pending =
  | { kind: "lock" }
  | { kind: "switch"; item: VaultItem | null }
  | { kind: "delete" };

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

function itemMeta(item: VaultItem): string {
  const username = textField(item, "username");
  const domain = displayUri(textField(item, "uri"));
  if (username && domain) return `${username} · ${domain}`;
  return username || domain || "No username";
}

export function VaultScreen({ email, open, onOpen, onLock, onLogout }: Props) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"success" | "danger">("success");
  const saving = useRef(false);
  const onLockRef = useRef(onLock);
  onLockRef.current = onLock;

  useEffect(() => {
    const idleMs = 5 * 60 * 1000;
    const hiddenMs = 60 * 1000;
    let hiddenTimer: number | undefined;

    // Idle and hidden-tab locks are immediate. They do not wait for a confirm dialog.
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

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const logins = useMemo(
    () => activeLogins(open.document.items, query),
    [open.document.items, query]
  );
  const others = useMemo(() => otherActiveItems(open.document.items), [open.document.items]);
  const loginCount = useMemo(() => activeLogins(open.document.items, "").length, [open.document.items]);
  const hasLogins = loginCount > 0;
  const selected = useMemo(
    () => open.document.items.find((item) => item.id === selectedId && !isDeleted(item)) ?? null,
    [open.document.items, selectedId]
  );

  async function copyValue(label: "username" | "password", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setToastTone("success");
      setToast("Copied.");
      if (label === "password") scheduleClipboardOverwrite();
    } catch {
      setToastTone("danger");
      setToast("Select the value and copy it.");
    }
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

  const detailRef = useRef<HTMLElement>(null);
  const detailKey = editing ? `edit:${draft?.source?.id ?? "new"}` : (selectedId ?? "");

  function showItem(item: VaultItem | null) {
    setSelectedId(item?.id ?? null);
    setEditing(false);
    setDraft(null);
    setPending(null);
    setShowPassword(false);
    setError(null);
  }

  function showNew() {
    setSelectedId(null);
    setDraft(draftFrom(null));
    setEditing(true);
    setPending(null);
    setShowPassword(false);
    setError(null);
  }

  useEffect(() => {
    const panel = detailRef.current;
    if (!panel || !detailKey) return;
    const wide = window.matchMedia("(min-width: 1200px)").matches;
    if (wide) {
      panel.scrollTop = 0;
      return;
    }
    panel.scrollIntoView({ block: "start" });
  }, [detailKey]);

  function selectItem(item: VaultItem) {
    if (editing && draft?.source?.id === item.id) return;
    if (editing && draft && isDirty(draft)) {
      setPending({ kind: "switch", item });
      return;
    }
    showItem(item);
  }

  function startNew() {
    if (editing && draft && isDirty(draft)) {
      setPending({ kind: "switch", item: null });
      return;
    }
    showNew();
  }

  function startEdit() {
    if (!selected) return;
    setDraft(draftFrom(selected));
    setEditing(true);
    setShowPassword(false);
    setError(null);
  }

  function cancelEdit() {
    setEditing(false);
    setDraft(null);
    setShowPassword(false);
    setError(null);
  }

  function requestLock() {
    if (editing && draft && isDirty(draft)) {
      setPending({ kind: "lock" });
      return;
    }
    void onLock();
  }

  async function persist(nextItemsDocument: OpenVault["document"], viewId: string | null) {
    if (saving.current || open.conflict) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveDocument(open, nextItemsDocument);
      onOpen(saved);
      setSelectedId(viewId);
      setEditing(false);
      setDraft(null);
      setPending(null);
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
      setSelectedId(null);
      setEditing(false);
      setDraft(null);
      setPending(null);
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
    const viewId = draft.source?.id ?? next.items[next.items.length - 1]?.id ?? null;
    void persist(next, viewId);
  }

  function confirmPending() {
    if (!pending) return;
    if (pending.kind === "lock") {
      setPending(null);
      void onLock();
      return;
    }
    if (pending.kind === "switch") {
      if (pending.item) showItem(pending.item);
      else showNew();
      return;
    }
    if (pending.kind === "delete" && selectedId) {
      const id = selectedId;
      setPending(null);
      void persist(tombstoneItem(open.document, id), null);
    }
  }

  const dialog =
    pending?.kind === "lock" ? (
      <Dialog
        title="Lock vault"
        description="Lock and discard unsaved changes?"
        cancelLabel="Stay"
        confirmLabel="Lock"
        onClose={() => setPending(null)}
        onConfirm={confirmPending}
      />
    ) : pending?.kind === "switch" ? (
      <Dialog
        title="Discard changes"
        description="Discard the unsaved login?"
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onClose={() => setPending(null)}
        onConfirm={confirmPending}
      />
    ) : pending?.kind === "delete" ? (
      <Dialog
        title="Delete login"
        description="Delete this login? It moves to the trash the extension already uses."
        cancelLabel="Keep"
        confirmLabel="Delete"
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={confirmPending}
      />
    ) : null;

  return (
    <VaultShell
      email={email}
      countLabel={loginCountLabel(loginCount)}
      collapsed={collapsed}
      onToggleCollapse={() => setCollapsed((value) => !value)}
      onLock={requestLock}
      onLogout={onLogout}
    >
      {open.conflict ? (
        <div className="error banner" role="alert">
          <p>This vault changed somewhere else. Reload before saving. Reload discards the edit on this page.</p>
          <Button variant="outline" onClick={() => void reload()} disabled={busy}>
            Reload vault
          </Button>
        </div>
      ) : null}

      <div className="vault-grid">
        <Card className="vault-list-card">
          <div className="vault-list-head">
            <TextField
              label="Search"
              value={query}
              onChange={setQuery}
              placeholder="Name, username, or URL"
              autoComplete="off"
              spellCheck={false}
            />
            <div className="row row-space">
              <Button variant="primary" onClick={startNew}>
                <Plus size={16} aria-hidden="true" />
                Add login
              </Button>
            </div>
          </div>
          <div className="vault-list-scroll">
          {logins.length === 0 ? (
            hasLogins ? (
              <p className="muted row-space">No logins match that search.</p>
            ) : others.length === 0 ? (
              <EmptyState
                icon={<KeyRound size={24} />}
                title="No saved items yet."
                body="Add a login to keep it in this vault. Passwords stay hidden until you choose Show."
              />
            ) : (
              <p className="muted row-space">No logins yet.</p>
            )
          ) : (
            <ul className="item-list">
              {logins.map((item) => {
                const updated = formatUpdated(item.updated_at);
                const meta = itemMeta(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={selectedId === item.id ? "item-button is-active" : "item-button"}
                      aria-pressed={selectedId === item.id}
                      onClick={() => selectItem(item)}
                    >
                      <KeyRound className="item-icon" size={18} aria-hidden="true" />
                      <span>
                        <span className="item-name">{textField(item, "name") || "Untitled"}</span>
                        <span className="item-meta" title={meta}>
                          {meta}
                        </span>
                        {updated ? <span className="item-time">Updated {updated}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {others.length > 0 ? (
            <div className="other">
              <h2>Other items</h2>
              <p className="muted">Shown here so they stay in the vault. Edit them in the extension.</p>
              <div>
                {others.map((item) => (
                  <div key={item.id} className="other-row">
                    <strong>{textField(item, "name") || "Untitled"}</strong>
                    <span>{item.type}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          </div>
        </Card>

        <Card ref={detailRef} className="vault-detail-card">
          {editing && draft ? (
            <form className="stack" onSubmit={saveDraft} autoComplete="off">
              <h2>{draft.source ? "Edit login" : "New login"}</h2>
              <TextField
                label="Name"
                value={draft.name}
                onChange={(name) => setDraft({ ...draft, name })}
                required
              />
              <TextField
                label="Username"
                value={draft.username}
                onChange={(username) => setDraft({ ...draft, username })}
                autoComplete="off"
                spellCheck={false}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyValue("username", draft.username)}
                    disabled={!draft.username}
                    aria-label="Copy username"
                  >
                    <Copy size={16} aria-hidden="true" />
                    Copy
                  </Button>
                }
              />
              <TextField
                label="Password"
                type="password"
                value={draft.password}
                onChange={(password) => setDraft({ ...draft, password })}
                revealed={showPassword}
                onToggleReveal={() => setShowPassword((value) => !value)}
                autoComplete="off"
                spellCheck={false}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyValue("password", draft.password)}
                    disabled={!draft.password}
                    aria-label="Copy password"
                  >
                    <Copy size={16} aria-hidden="true" />
                    Copy
                  </Button>
                }
              />
              <TextField
                label="URL"
                value={draft.uri}
                onChange={(uri) => setDraft({ ...draft, uri })}
                autoComplete="off"
                spellCheck={false}
              />
              <TextArea
                label="Notes"
                value={draft.notes}
                onChange={(notes) => setDraft({ ...draft, notes })}
                rows={3}
              />
              {error ? (
                <div className="error" role="alert">
                  {error}
                </div>
              ) : null}
              <div className="row">
                <Button type="submit" variant="primary" loading={busy} loadingLabel="Saving…" disabled={open.conflict}>
                  Save
                </Button>
                <Button variant="ghost" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : selected ? (
            <div className="stack">
              <p className="view-kicker">Login</p>
              <h2>{textField(selected, "name") || "Untitled"}</h2>
              {formatUpdated(selected.updated_at) ? (
                <p className="view-kicker">Updated {formatUpdated(selected.updated_at)}</p>
              ) : null}
              <div className="view-field">
                <div className="field-label-row">
                  <span className="view-label">Username</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyValue("username", textField(selected, "username"))}
                    disabled={!textField(selected, "username")}
                    aria-label="Copy username"
                  >
                    <Copy size={16} aria-hidden="true" />
                    Copy
                  </Button>
                </div>
                <p className="view-value">{textField(selected, "username") || "No username"}</p>
              </div>
              <div className="view-field">
                <div className="field-label-row">
                  <span className="view-label">Password</span>
                  <div className="row">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowPassword((value) => !value)}
                      disabled={!textField(selected, "password")}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      {showPassword ? "Hide" : "Show"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void copyValue("password", textField(selected, "password"))}
                      disabled={!textField(selected, "password")}
                      aria-label="Copy password"
                    >
                      <Copy size={16} aria-hidden="true" />
                      Copy
                    </Button>
                  </div>
                </div>
                <p className={showPassword ? "view-value" : "view-secret"}>
                  {textField(selected, "password") ? (showPassword ? textField(selected, "password") : "••••••••") : "No password"}
                </p>
              </div>
              <div className="view-field">
                <span className="view-label">URL</span>
                <p className="view-value">{textField(selected, "uri") || "No URL"}</p>
              </div>
              {textField(selected, "notes") ? (
                <div className="view-field">
                  <span className="view-label">Notes</span>
                  <p className="view-value view-notes">{textField(selected, "notes")}</p>
                </div>
              ) : null}
              {error ? (
                <div className="error" role="alert">
                  {error}
                </div>
              ) : null}
              <div className="row">
                <Button variant="primary" onClick={startEdit}>
                  <Pencil size={16} aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setPending({ kind: "delete" })}
                  disabled={busy || open.conflict}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<KeyRound size={24} />}
              title="Select a login"
              body="Select a login to view it. Passwords stay hidden until you choose Show."
            />
          )}
        </Card>
      </div>
      {dialog}
      <Toast message={toast} tone={toastTone} />
    </VaultShell>
  );
}
