import { getAccessToken, getUserId } from "../auth/tokens";
import { getDeviceId } from "../devices/device";
import { ApiError, ExtensionError, userFacingMessage } from "../shared/errors";
import { STORAGE_KEYS } from "../shared/constants";
import { storageLocalSet } from "../shared/browser";
import * as vaultApi from "../api/vault-api";
import * as syncApi from "../api/sync-api";
import {
  encryptCurrentVault,
  getDecryptedVault,
  getWrappedKeyCache,
  loadDecryptedFromStorage,
  lockVault,
  requireUnlockedVault,
  setDecryptedVault,
  setWrappedKeyCache,
} from "../vault/vault";
import {
  getEncryptedVault,
  saveEncryptedVault,
  getLatestConflict,
  clearConflicts,
  getPendingChangeCount,
  listPendingChanges,
  getLatestPendingChange,
  saveVaultAndPending,
  completePendingUpload,
  saveConflictState,
  saveRemoteDeletionConflict,
  clearConflictIfMatch,
  clearPendingIfConflictMatches,
  wipeLocalVaultState,
  type ConflictSnapshot,
} from "../vault/storage";
import {
  createEmptyVault,
  mergeVaults,
  parseVault,
  pruneTombstones,
  serializeVault,
} from "../vault/codec";
import { rehydrateDek } from "../background/session-key";
import { encryptVault } from "../vault/crypto";
import type { EncryptedVaultMeta } from "../vault/vault-types";
import {
  analyzeVaultConflict,
  type ConflictDiffSummary,
} from "./conflict-diff";
import type { VaultSyncEventReason } from "../shared/messages";
import {
  withVaultStateLock,
} from "../vault/mutation-coordinator";

const LOCAL_PENDING_ID = "local-vault-latest";
const SAVE_DEBOUNCE_MS = 300;

let uploadTail: Promise<void> = Promise.resolve();
let uploadTimer: ReturnType<typeof setTimeout> | null = null;
let syncSessionGeneration = 0;
let uploadsSuspended = false;
let uploadRequestedWhileSuspended = false;
let suspensionTail: Promise<void> = Promise.resolve();

type UploadOptions = {
  baseRevision?: number;
  fetchLatestRevision?: boolean;
};

type VaultPayload = Awaited<ReturnType<typeof encryptCurrentVault>>;

function withUploadLock<T>(task: () => Promise<T>): Promise<T> {
  const run = uploadTail.then(task, task);
  uploadTail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function metaFromPayload(
  payload: VaultPayload,
  revision: number,
  previous?: EncryptedVaultMeta | null,
  etag?: string
): EncryptedVaultMeta {
  return {
    encrypted_vault: payload.encrypted_vault,
    wrapped_vault_key: payload.wrapped_vault_key,
    vault_version: payload.vault_version,
    revision,
    recovery_wrapped_vault_key: payload.recovery_wrapped_vault_key,
    recovery_salt: payload.recovery_salt,
    recovery_kdf_algorithm: payload.recovery_kdf_algorithm,
    recovery_kdf_iterations: payload.recovery_kdf_iterations,
    etag: etag ?? previous?.etag,
    updated_at: new Date().toISOString(),
  };
}

function payloadMetadataMatchesRemote(
  payload: VaultPayload,
  remote: NonNullable<Awaited<ReturnType<typeof vaultApi.getVault>>["vault"]>
): boolean {
  return (
    payload.wrapped_vault_key === (remote.wrapped_vault_key ?? "") &&
    payload.vault_version === remote.vault_version &&
    (payload.recovery_wrapped_vault_key ?? null) ===
      (remote.recovery_wrapped_vault_key ?? null) &&
    (payload.recovery_salt ?? null) === (remote.recovery_salt ?? null) &&
    (payload.recovery_kdf_algorithm ?? null) ===
      (remote.recovery_kdf_algorithm ?? null) &&
    (payload.recovery_kdf_iterations ?? null) ===
      (remote.recovery_kdf_iterations ?? null)
  );
}

function metaFromRemote(
  remote: Awaited<ReturnType<typeof vaultApi.getVault>>["vault"],
  etag?: string
): EncryptedVaultMeta | null {
  if (!remote) return null;
  return {
    encrypted_vault: remote.encrypted_vault,
    wrapped_vault_key: remote.wrapped_vault_key ?? "",
    vault_version: remote.vault_version,
    revision: remote.revision,
    recovery_wrapped_vault_key: remote.recovery_wrapped_vault_key ?? undefined,
    recovery_salt: remote.recovery_salt ?? undefined,
    recovery_kdf_algorithm: remote.recovery_kdf_algorithm ?? undefined,
    recovery_kdf_iterations: remote.recovery_kdf_iterations ?? undefined,
    etag,
    updated_at: new Date().toISOString(),
  };
}

async function notifySyncEvent(reason: VaultSyncEventReason): Promise<void> {
  try {
    await chrome.runtime.sendMessage({
      type: "VAULT_SYNC_EVENT",
      target: "extension-pages",
      reason,
    });
  } catch {
    // No extension page is open.
  }
}

export async function persistCurrentVaultLocally(): Promise<void> {
  const stored = await getEncryptedVault();
  const payload = await encryptCurrentVault();
  const revision = stored?.revision ?? 0;
  const ownerUserId = (await getUserId()) ?? undefined;
  const clientMutationId = crypto.randomUUID();
  const pending = {
    id: LOCAL_PENDING_ID,
    payload: JSON.stringify(payload),
    baseRevision: revision,
    clientMutationId,
    createdAt: new Date().toISOString(),
    ownerUserId,
  };
  await saveVaultAndPending(
    { ...metaFromPayload(payload, revision, stored), ownerUserId },
    pending
  );
  await notifySyncEvent("status_changed");
}

export function invalidateSyncSession(): void {
  syncSessionGeneration += 1;
  if (uploadTimer) {
    clearTimeout(uploadTimer);
    uploadTimer = null;
  }
}

async function sessionIsCurrent(
  generation: number,
  ownerUserId: string | undefined
): Promise<boolean> {
  if (generation !== syncSessionGeneration) return false;
  const currentOwner = (await getUserId()) ?? undefined;
  return !ownerUserId || currentOwner === ownerUserId;
}

export function scheduleVaultUpload(delayMs = SAVE_DEBOUNCE_MS): void {
  if (uploadsSuspended) {
    uploadRequestedWhileSuspended = true;
    return;
  }
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => {
    uploadTimer = null;
    void (async () => {
      try {
        const accessToken = await getAccessToken();
        if (!accessToken || (await getLatestConflict())) return;
        await uploadVault(accessToken);
      } catch {
        // The durable pending row is retried by explicit or alarm sync.
      } finally {
        await notifySyncEvent("status_changed");
      }
    })();
  }, delayMs);
}

export async function withUploadsSuspended<T>(
  task: () => Promise<T>
): Promise<T> {
  const run = suspensionTail.then(async () => {
    uploadsSuspended = true;
    uploadRequestedWhileSuspended = false;
    invalidateSyncSession();
    await uploadTail;
    try {
      return await task();
    } finally {
      uploadsSuspended = false;
      if (
        uploadRequestedWhileSuspended &&
        (await getPendingChangeCount()) > 0
      ) {
        scheduleVaultUpload(0);
      }
    }
  });
  suspensionTail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function persistAndScheduleVaultUpload(): Promise<void> {
  await persistCurrentVaultLocally();
  scheduleVaultUpload();
}

export async function resumePendingVaultUpload(): Promise<void> {
  if ((await getPendingChangeCount()) === 0) return;
  const vault = await getDecryptedVault();
  if (vault) scheduleVaultUpload(0);
}

export async function downloadAndCacheVault(
  accessToken: string
): Promise<void> {
  const generation = syncSessionGeneration;
  const ownerUserId = (await getUserId()) ?? undefined;
  const stored = await getEncryptedVault();
  const result = await vaultApi.getVault(
    accessToken,
    stored?.etag
  );

  if (result.notModified) {
    return;
  }

  await withVaultStateLock(async () => {
    if (!(await sessionIsCurrent(generation, ownerUserId))) return;
    if ((await getPendingChangeCount()) > 0) return;
    const current = await getEncryptedVault();
    if ((current?.revision ?? 0) !== (stored?.revision ?? 0)) return;

    if (result.notFound) {
      await wipeLocalVaultState();
      await lockVault();
      await notifySyncEvent("remote_applied");
      return;
    }
    if (!result.vault) return;
    const localWrapped = getWrappedKeyCache() ?? current?.wrapped_vault_key;
    if (
      localWrapped &&
      result.vault.wrapped_vault_key &&
      localWrapped !== result.vault.wrapped_vault_key
    ) {
      await lockVault();
      throw new ExtensionError(
        "MASTER_PASSWORD_CHANGED",
        "Master password was changed on another device. Unlock with your new master password."
      );
    }

    const meta = {
      ...metaFromRemote(result.vault, result.etag)!,
      ownerUserId,
    };
    await saveEncryptedVault(meta);
    await storageLocalSet({
      [STORAGE_KEYS.LOCAL_REVISION]: result.vault.revision,
      [STORAGE_KEYS.VAULT_ETAG]: result.etag ?? "",
    });
    await loadDecryptedFromStorage();
    await notifySyncEvent("remote_applied");
  });
}

export async function uploadVault(
  accessToken: string,
  options: UploadOptions = {}
): Promise<number> {
  if (uploadsSuspended) {
    throw new ExtensionError(
      "SYNC_CONFLICT",
      "Vault sync is paused while the vault is being reset."
    );
  }
  return withUploadLock(async () => {
    const generation = syncSessionGeneration;
    const initial = await withVaultStateLock(async () => {
      let stored = await getEncryptedVault();
      let pending = await getLatestPendingChange();
      if (!pending) {
        const payload = await encryptCurrentVault();
        const ownerUserId = (await getUserId()) ?? undefined;
        pending = {
          id: LOCAL_PENDING_ID,
          payload: JSON.stringify(payload),
          baseRevision: options.baseRevision ?? stored?.revision ?? 0,
          clientMutationId: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          ownerUserId,
        };
        stored = {
          ...metaFromPayload(payload, pending.baseRevision, stored),
          ownerUserId,
        };
        await saveVaultAndPending(stored, pending);
      }
      return { stored, pending };
    });
    const { stored, pending } = initial;
    const ownerUserId = pending.ownerUserId ?? stored?.ownerUserId;
    if (!ownerUserId) {
      throw new ExtensionError(
        "PENDING_ACCOUNT_MISMATCH",
        "Pending vault changes have no account owner."
      );
    }
    if (!(await sessionIsCurrent(generation, ownerUserId))) {
      throw new ExtensionError(
        "PENDING_ACCOUNT_MISMATCH",
        "Pending vault changes belong to another account."
      );
    }

    const payload = JSON.parse(pending.payload) as VaultPayload;
    let baseRevision = options.baseRevision ?? pending.baseRevision;
    if (options.fetchLatestRevision) {
      const latest = await vaultApi.getVault(accessToken);
      baseRevision = latest.vault?.revision ?? 0;
    }

    const deviceId = await getDeviceId();

    try {
      const { vault } = await vaultApi.putVault(accessToken, {
        ...payload,
        base_revision: baseRevision,
        client_mutation_id: pending.clientMutationId,
        device_id: deviceId ?? undefined,
      });

      if (!(await sessionIsCurrent(generation, ownerUserId))) {
        throw new ExtensionError(
          "PENDING_ACCOUNT_MISMATCH",
          "Account changed while the vault was syncing."
        );
      }
      if (vault.encrypted_vault !== payload.encrypted_vault) {
        const result = await handleConflict(accessToken, {
          vault,
          notModified: false,
        });
        if (result.resolved) return result.revision;
        throw new ApiError(
          409,
          "VAULT_REVISION_CONFLICT",
          "The server advanced after this change was saved.",
          { conflictAlreadyCaptured: true }
        );
      }

      const completion = await withVaultStateLock(async () => {
        if (!(await sessionIsCurrent(generation, ownerUserId))) {
          return { hasNewerPending: true, ownerMismatch: true };
        }
        const result = await completePendingUpload(
          pending.clientMutationId,
          ownerUserId,
          {
            ...metaFromPayload(payload, vault.revision, stored),
            ownerUserId,
          }
        );
        if (!result.ownerMismatch && !result.superseded) {
          await storageLocalSet({
            [STORAGE_KEYS.LOCAL_REVISION]: vault.revision,
          });
        }
        return result;
      });
      if (completion.ownerMismatch) {
        throw new ExtensionError(
          "PENDING_ACCOUNT_MISMATCH",
          "Account changed while the vault was syncing."
        );
      }
      if (completion.hasNewerPending) scheduleVaultUpload(0);
      await notifySyncEvent("status_changed");
      return vault.revision;
    } catch (err) {
      if (err instanceof ApiError && err.code === "VAULT_REVISION_CONFLICT") {
        if (err.details?.conflictAlreadyCaptured === true) throw err;
        const result = await handleConflict(accessToken);
        if (result.resolved) {
          await notifySyncEvent("status_changed");
          return result.revision;
        }
      }
      await notifySyncEvent("status_changed");
      throw err;
    }
  });
}

async function handleConflict(
  accessToken: string,
  suppliedRemote?: Awaited<ReturnType<typeof vaultApi.getVault>>
): Promise<{ resolved: boolean; revision: number }> {
  const generation = syncSessionGeneration;
  const ownerUserId = (await getUserId()) ?? undefined;
  const remoteResult = suppliedRemote ?? (await vaultApi.getVault(accessToken));

  if (!remoteResult.vault) {
    const dek = await rehydrateDek();
    if (!dek) {
      throw new ExtensionError(
        "VAULT_LOCKED",
        "Unlock your vault to finish syncing."
      );
    }
    const remoteVault = await encryptVault(
      dek,
      serializeVault(createEmptyVault())
    );
    return withVaultStateLock(async () => {
      if (!(await sessionIsCurrent(generation, ownerUserId))) {
        throw new ExtensionError(
          "PENDING_ACCOUNT_MISMATCH",
          "Account changed while resolving a sync conflict."
        );
      }
      const localVault = await requireUnlockedVault();
      const localEncrypted = await getEncryptedVault();
      const snapshot: ConflictSnapshot = {
        id: crypto.randomUUID(),
        localVault: serializeVault(localVault),
        remoteVault,
        localRevision: localEncrypted?.revision ?? 0,
        remoteRevision: 0,
        createdAt: new Date().toISOString(),
        ownerUserId,
        remoteDeleted: true,
      };
      await saveRemoteDeletionConflict(snapshot);
      await notifySyncEvent("conflict_created");
      return { resolved: false, revision: 0 };
    });
  }

  const remote = remoteResult.vault;
  const dek = await rehydrateDek();
  if (!dek) {
    throw new ExtensionError("VAULT_LOCKED", "Unlock your vault to finish syncing.");
  }

  const { decryptVault } = await import("../vault/crypto");
  const remoteJson = await decryptVault(dek, remote.encrypted_vault);
  const remoteDoc = parseVault(remoteJson);
  return withVaultStateLock(async () => {
    if (!(await sessionIsCurrent(generation, ownerUserId))) {
      throw new ExtensionError(
        "PENDING_ACCOUNT_MISMATCH",
        "Account changed while resolving a sync conflict."
      );
    }
    const localVault = await requireUnlockedVault();
    const localEncrypted = await getEncryptedVault();
    const localWrapped = getWrappedKeyCache() ?? localEncrypted?.wrapped_vault_key;
    if (
      localWrapped &&
      remote.wrapped_vault_key &&
      localWrapped !== remote.wrapped_vault_key
    ) {
      await lockVault();
      throw new ExtensionError(
        "MASTER_PASSWORD_CHANGED",
        "Master password was changed on another device. Unlock with your new master password."
      );
    }

    const createdAt = new Date().toISOString();
    const diff = analyzeVaultConflict(localVault, remoteDoc, {
      localRevision: localEncrypted?.revision ?? 0,
      remoteRevision: remote.revision,
      createdAt,
    });
    const remoteMeta = {
      ...metaFromRemote(remote, remoteResult.etag)!,
      ownerUserId,
    };

    if (diff.totalDifferences === 0) {
      const pending = await getLatestPendingChange();
      if (pending) {
        const pendingPayload = JSON.parse(pending.payload) as VaultPayload;
        if (!payloadMetadataMatchesRemote(pendingPayload, remote)) {
          const completion = await completePendingUpload(
            "__rebase_semantically_identical_pending__",
            ownerUserId,
            remoteMeta
          );
          if (completion.hasNewerPending) scheduleVaultUpload(0);
          await clearConflicts();
          return { resolved: true, revision: remote.revision };
        }
        await completePendingUpload(
          pending.clientMutationId,
          ownerUserId,
          remoteMeta
        );
      } else {
        await saveEncryptedVault(remoteMeta);
      }
      setDecryptedVault(remoteDoc);
      setWrappedKeyCache(remote.wrapped_vault_key ?? "");
      await clearConflicts();
      return { resolved: true, revision: remote.revision };
    }

    const snapshot = {
      id: crypto.randomUUID(),
      localVault: serializeVault(localVault),
      remoteVault: remote.encrypted_vault,
      localRevision: localEncrypted?.revision ?? 0,
      remoteRevision: remote.revision,
      createdAt,
      ownerUserId,
    };
    await saveConflictState(remoteMeta, snapshot);
    setWrappedKeyCache(remote.wrapped_vault_key ?? "");
    const { merged } = mergeVaults(localVault, remoteDoc);
    setDecryptedVault(merged);
    await notifySyncEvent("conflict_created");
    return { resolved: false, revision: remote.revision };
  });
}

export async function syncNow(): Promise<void> {
  const accessToken = await getAccessToken();
  if (!accessToken) return;

  if (await getLatestConflict()) {
    if (!(await healIdenticalConflict(accessToken))) return;
  }

  const pending = await getPendingChangeCount();
  if (pending > 0) {
    const vault = await getDecryptedVault();
    if (vault) await uploadVault(accessToken);
    return;
  }

  const stored = await getEncryptedVault();
  const syncState = await syncApi.getSyncState(
    accessToken,
    stored?.revision ?? 0
  );

  if (!syncState.has_vault && stored) {
    await downloadAndCacheVault(accessToken);
  } else if (syncState.current_revision > (stored?.revision ?? 0)) {
    await downloadAndCacheVault(accessToken);
  }
}

export type SyncAttemptResult =
  | { ok: true }
  | { ok: false; error: string; code?: string };

function syncFailure(err: unknown): SyncAttemptResult {
  if (err instanceof ExtensionError) {
    return { ok: false, error: err.message, code: err.code };
  }
  if (err instanceof ApiError) {
    return { ok: false, error: userFacingMessage(err), code: err.code };
  }
  return { ok: false, error: userFacingMessage(err) };
}

/** Upload vault after a local mutation (e.g. import). Retries queued changes; never throws. */
export async function syncAfterImport(): Promise<SyncAttemptResult> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return {
      ok: false,
      error:
        "Not signed in. Your import is saved on this device — sign in and use Sync to back up to the server.",
      code: "AUTH_REQUIRED",
    };
  }

  try {
    await uploadVault(accessToken);

    let pending = await getPendingChangeCount();
    if (pending > 0) {
      await syncNow();
      pending = await getPendingChangeCount();
    }

    const conflict = await getLatestConflict();
    if (conflict) {
      return {
        ok: false,
        error:
          "The server has a different copy of your vault. Resolve the sync conflict from the vault toolbar, then sync again.",
        code: "VAULT_CONFLICT",
      };
    }

    if (pending > 0) {
      return {
        ok: false,
        error:
          "Import saved locally but upload did not finish. Check your connection and tap Sync now below.",
        code: "PENDING_CHANGES",
      };
    }

    return { ok: true };
  } catch (err) {
    const conflict = await getLatestConflict();
    if (conflict) {
      return {
        ok: false,
        error:
          "The server has a different copy of your vault. Resolve the sync conflict from the vault toolbar, then sync again.",
        code: "VAULT_CONFLICT",
      };
    }
    return syncFailure(err);
  }
}

async function diffFromSnapshot(
  conflict: ConflictSnapshot
): Promise<ConflictDiffSummary> {
  const localDoc = parseVault(conflict.localVault);
  const dek = await rehydrateDek();
  if (!dek) {
    throw new ExtensionError(
      "VAULT_LOCKED",
      "Unlock your vault to see what changed."
    );
  }

  const { decryptVault } = await import("../vault/crypto");
  const remoteJson = await decryptVault(dek, conflict.remoteVault);
  const remoteDoc = parseVault(remoteJson);

  return analyzeVaultConflict(localDoc, remoteDoc, {
    localRevision: conflict.localRevision,
    remoteRevision: conflict.remoteRevision,
    createdAt: conflict.createdAt,
  });
}

export async function getConflictDetails(): Promise<ConflictDiffSummary | null> {
  const conflict = await getLatestConflict();
  if (!conflict) return null;
  if (conflict.ownerUserId !== ((await getUserId()) ?? undefined)) return null;
  return diffFromSnapshot(conflict);
}

export async function healIdenticalConflict(
  accessToken?: string
): Promise<boolean> {
  const conflict = await getLatestConflict();
  if (!conflict) return true;
  const ownerUserId = (await getUserId()) ?? undefined;
  if (conflict.ownerUserId !== ownerUserId) return false;
  if ((await getPendingChangeCount()) > 0) return false;
  const diff = await diffFromSnapshot(conflict);
  if (diff.totalDifferences !== 0) return false;

  const token = accessToken ?? (await getAccessToken());
  if (!token) return false;
  await alignWithServer(token);
  await clearConflictIfMatch(conflict.id, ownerUserId);
  await notifySyncEvent("status_changed");
  return true;
}

/**
 * Flush ciphertext that was durably saved before sign-in/unlock. A 409 is
 * intentionally left pending so unlock can build the normal conflict details.
 */
export async function flushPendingEncryptedVault(
  accessToken: string,
  userId?: string
): Promise<boolean> {
  const pending = await listPendingChanges();
  if (pending.length === 0) return true;
  const latest = pending.reduce((value, change) =>
    change.createdAt >= value.createdAt ? change : value
  );
  if (!userId || !latest.ownerUserId || latest.ownerUserId !== userId) return false;
  return withUploadLock(async () => {
    const stored = await getEncryptedVault();
    if (!stored) return false;
    const payload = JSON.parse(latest.payload) as VaultPayload;
    const deviceId = await getDeviceId();
    try {
      const { vault } = await vaultApi.putVault(accessToken, {
        ...payload,
        base_revision: latest.baseRevision,
        client_mutation_id: latest.clientMutationId,
        device_id: deviceId ?? undefined,
      });
      if (vault.encrypted_vault !== payload.encrypted_vault) return false;
      const completion = await completePendingUpload(
        latest.clientMutationId,
        userId,
        { ...metaFromPayload(payload, vault.revision, stored), ownerUserId: userId }
      );
      if (
        completion.ownerMismatch ||
        completion.hasNewerPending ||
        completion.superseded
      ) return false;
      await notifySyncEvent("status_changed");
      return true;
    } catch {
      return false;
    }
  });
}

async function alignWithServer(accessToken: string): Promise<void> {
  await downloadAndCacheVault(accessToken);
  await loadDecryptedFromStorage();
}

export async function resolveConflict(
  choice: "keep_local" | "keep_remote"
): Promise<void> {
  const conflict = await getLatestConflict();
  if (!conflict) return;

  const accessToken = await getAccessToken();
  const ownerUserId = (await getUserId()) ?? undefined;
  if (!accessToken) {
    throw new ExtensionError(
      "AUTH_REQUIRED",
      "Sign in to resolve the sync conflict."
    );
  }
  if (!ownerUserId || conflict.ownerUserId !== ownerUserId) {
    throw new ExtensionError(
      "PENDING_ACCOUNT_MISMATCH",
      "This conflict belongs to another account."
    );
  }

  const diff = await diffFromSnapshot(conflict);
  const vaultsMatch = diff.totalDifferences === 0;

  if (choice === "keep_remote" || vaultsMatch) {
    const matched = await withVaultStateLock(() =>
      clearPendingIfConflictMatches(conflict.id, ownerUserId)
    );
    if (!matched) {
      throw new ExtensionError(
        "SYNC_CONFLICT",
        "A newer conflict replaced this one. Review it before continuing."
      );
    }
    await alignWithServer(accessToken);
    await clearConflictIfMatch(conflict.id, ownerUserId);
    await notifySyncEvent("status_changed");
    return;
  }

  const localDoc = pruneTombstones(parseVault(conflict.localVault));
  await withVaultStateLock(async () => {
    const matched = await clearPendingIfConflictMatches(
      conflict.id,
      ownerUserId
    );
    if (!matched) {
      throw new ExtensionError(
        "SYNC_CONFLICT",
        "A newer conflict replaced this one. Review it before continuing."
      );
    }
    setDecryptedVault(localDoc);
    await persistCurrentVaultLocally();
  });

  try {
    await uploadVault(accessToken, { fetchLatestRevision: true });
  } catch (err) {
    if (
      vaultsMatch &&
      err instanceof ApiError &&
      err.code === "VAULT_REVISION_CONFLICT"
    ) {
      await alignWithServer(accessToken);
      await clearConflictIfMatch(conflict.id, ownerUserId);
      await notifySyncEvent("status_changed");
      return;
    }
    throw err;
  }
  await clearConflictIfMatch(conflict.id, ownerUserId);
  await notifySyncEvent("remote_applied");
  await notifySyncEvent("status_changed");
}

export { getPendingChangeCount };
