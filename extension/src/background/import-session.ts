import { ExtensionError } from "../shared/errors";
import {
  getEncryptedVault,
  getLatestConflict,
  getLatestPendingChange,
} from "../vault/storage";
import { commitImportBatch } from "../vault/vault";
import type { NewLoginItem, NewSecureNoteItem } from "../vault/vault-types";
import { IMPORT_SESSION_TTL_MS } from "../import/constants";
import { MAX_SESSION_ITEMS } from "../import/types";
import {
  storageSessionGet,
  storageSessionRemove,
  storageSessionSet,
} from "../shared/browser";

export type ImportSession = {
  sessionId: string;
  baseRevision: number;
  baseItemCount: number;
  logins: NewLoginItem[];
  secureNotes: NewSecureNoteItem[];
  createdAt: number;
  expiresAt: number;
  lastActivityAt: number;
  baseMutationId: string | null;
};

export type ImportSessionStartResult = {
  sessionId: string;
  baseRevision: number;
  maxItems: number;
  chunkSize: number;
};

let activeSession: ImportSession | null = null;
const IMPORT_SESSION_KEY = "active_import_session";

async function persistSession(): Promise<void> {
  if (activeSession) {
    try {
      await storageSessionSet({ [IMPORT_SESSION_KEY]: activeSession });
    } catch {
      // Keep large imports working in memory when session-storage quota is
      // exceeded. A worker restart then follows the explicit restart flow.
      await storageSessionRemove([IMPORT_SESSION_KEY]);
    }
  } else {
    await storageSessionRemove([IMPORT_SESSION_KEY]);
  }
}

async function hydrateSession(): Promise<void> {
  if (activeSession) return;
  const stored = await storageSessionGet<Record<string, unknown>>([
    IMPORT_SESSION_KEY,
  ]);
  const session = stored[IMPORT_SESSION_KEY];
  if (session && typeof session === "object") {
    activeSession = session as ImportSession;
  }
}

function touchSession(session: ImportSession): void {
  session.lastActivityAt = Date.now();
  session.expiresAt = session.lastActivityAt + IMPORT_SESSION_TTL_MS;
}

async function assertSession(sessionId: string): Promise<ImportSession> {
  await hydrateSession();
  if (!activeSession || activeSession.sessionId !== sessionId) {
    throw new ExtensionError(
      "IMPORT_SESSION_NOT_FOUND",
      "Import was interrupted. Restart the import and review it again."
    );
  }
  if (Date.now() > activeSession.expiresAt) {
    activeSession = null;
    await persistSession();
    throw new ExtensionError("IMPORT_SESSION_EXPIRED", "Import session expired.");
  }
  touchSession(activeSession);
  await persistSession();
  return activeSession;
}

export async function startImportSession(): Promise<ImportSessionStartResult> {
  const conflict = await getLatestConflict();
  if (conflict) {
    throw new ExtensionError("VAULT_CONFLICT", "Resolve sync conflict before importing.");
  }

  if (activeSession) {
    activeSession = null;
    await persistSession();
  }

  const stored = await getEncryptedVault();
  const pending = await getLatestPendingChange();
  const now = Date.now();
  const sessionId = crypto.randomUUID();

  activeSession = {
    sessionId,
    baseRevision: stored?.revision ?? 0,
    baseItemCount: 0,
    logins: [],
    secureNotes: [],
    createdAt: now,
    expiresAt: now + IMPORT_SESSION_TTL_MS,
    lastActivityAt: now,
    baseMutationId: pending?.clientMutationId ?? null,
  };
  await persistSession();

  return {
    sessionId,
    baseRevision: activeSession.baseRevision,
    maxItems: MAX_SESSION_ITEMS,
    chunkSize: 150,
  };
}

export async function appendImportSession(
  sessionId: string,
  logins: NewLoginItem[],
  secureNotes: NewSecureNoteItem[]
): Promise<{ totalBuffered: number }> {
  const session = await assertSession(sessionId);
  const nextTotal =
    session.logins.length +
    session.secureNotes.length +
    logins.length +
    secureNotes.length;
  if (nextTotal > MAX_SESSION_ITEMS) {
    throw new ExtensionError(
      "IMPORT_SESSION_LIMIT",
      `Import exceeds maximum of ${MAX_SESSION_ITEMS} items.`
    );
  }
  session.logins.push(...logins);
  session.secureNotes.push(...secureNotes);
  await persistSession();
  return { totalBuffered: nextTotal };
}

export async function commitImportSession(sessionId: string) {
  const conflict = await getLatestConflict();
  if (conflict) {
    throw new ExtensionError("VAULT_CONFLICT", "Resolve sync conflict before importing.");
  }

  const session = await assertSession(sessionId);
  const stored = await getEncryptedVault();
  const currentRevision = stored?.revision ?? 0;
  const pending = await getLatestPendingChange();
  if (
    currentRevision !== session.baseRevision ||
    (pending?.clientMutationId ?? null) !== session.baseMutationId
  ) {
    activeSession = null;
    await persistSession();
    throw new ExtensionError(
      "IMPORT_REVISION_MISMATCH",
      "Vault changed since import started. Review and try again."
    );
  }

  const result = await commitImportBatch(session.logins, session.secureNotes);
  activeSession = null;
  await persistSession();
  return result;
}

export async function cancelImportSession(sessionId: string): Promise<void> {
  await hydrateSession();
  if (activeSession?.sessionId === sessionId) {
    activeSession = null;
    await persistSession();
  }
}

export async function clearImportSessionForTests(): Promise<void> {
  activeSession = null;
  await persistSession();
}

export function clearImportSessionMemoryForTests(): void {
  activeSession = null;
}
