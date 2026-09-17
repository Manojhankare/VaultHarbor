import {
  IDB_NAME,
  IDB_VERSION,
  LEGACY_IDB_NAME,
  STORAGE_KEYS,
} from "../shared/constants";
import { storageLocalRemove } from "../shared/browser";
import type { EncryptedVaultMeta } from "../vault/vault-types";

export type PendingChange = {
  id: string;
  payload: string;
  baseRevision: number;
  clientMutationId: string;
  createdAt: string;
  ownerUserId?: string;
};

export type UploadCompletion = {
  hasNewerPending: boolean;
  ownerMismatch: boolean;
  superseded?: boolean;
};

export type ConflictSnapshot = {
  id: string;
  localVault: string;
  remoteVault: string;
  localRevision: number;
  remoteRevision: number;
  createdAt: string;
  ownerUserId?: string;
  remoteDeleted?: boolean;
};

export type LocalDataOwnership = {
  vaultOwnerUserId?: string;
  pendingOwnerUserId?: string;
  conflictOwnerUserId?: string;
  hasPending: boolean;
  hasConflict: boolean;
};

type StoreNames = "vault" | "meta" | "pending" | "conflicts";

const IDB_STORES: StoreNames[] = ["vault", "meta", "pending", "conflicts"];

function ensureObjectStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains("vault")) {
    db.createObjectStore("vault", { keyPath: "id" });
  }
  if (!db.objectStoreNames.contains("meta")) {
    db.createObjectStore("meta", { keyPath: "key" });
  }
  if (!db.objectStoreNames.contains("pending")) {
    db.createObjectStore("pending", { keyPath: "id" });
  }
  if (!db.objectStoreNames.contains("conflicts")) {
    db.createObjectStore("conflicts", { keyPath: "id" });
  }
}

function openDbRaw(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, IDB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      ensureObjectStores(request.result);
    };
  });
}

function deleteDb(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function storeHasData(
  db: IDBDatabase,
  storeName: StoreNames
): Promise<boolean> {
  if (!db.objectStoreNames.contains(storeName)) {
    return false;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).count();
    request.onsuccess = () => resolve(request.result > 0);
    request.onerror = () => reject(request.error);
  });
}

async function copyStore(
  source: IDBDatabase,
  target: IDBDatabase,
  storeName: StoreNames
): Promise<void> {
  if (!source.objectStoreNames.contains(storeName)) {
    return;
  }
  const records = await new Promise<unknown[]>((resolve, reject) => {
    const tx = source.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result as unknown[]);
    request.onerror = () => reject(request.error);
  });
  if (records.length === 0) return;
  await new Promise<void>((resolve, reject) => {
    const tx = target.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    for (const record of records) {
      store.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Copy legacy VaultSync IndexedDB into vaultharbor if needed (idempotent). */
export async function migrateLegacyIdbIfNeeded(): Promise<void> {
  let legacy: IDBDatabase | null = null;
  try {
    legacy = await openDbRaw(LEGACY_IDB_NAME);
  } catch {
    return;
  }

  try {
    const legacyHasData = await Promise.all(
      IDB_STORES.map((s) => storeHasData(legacy!, s))
    ).then((counts) => counts.some(Boolean));

    if (!legacyHasData) {
      legacy.close();
      await deleteDb(LEGACY_IDB_NAME);
      return;
    }

    const current = await openDbRaw(IDB_NAME);
    try {
      const currentHasData = await Promise.all(
        IDB_STORES.map((s) => storeHasData(current, s))
      ).then((counts) => counts.some(Boolean));

      if (!currentHasData) {
        for (const storeName of IDB_STORES) {
          await copyStore(legacy, current, storeName);
        }
      }
      await deleteDb(LEGACY_IDB_NAME);
    } finally {
      current.close();
    }
  } finally {
    legacy.close();
  }
}

let migrationPromise: Promise<void> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!migrationPromise) {
    migrationPromise = migrateLegacyIdbIfNeeded();
  }
  return migrationPromise.then(() => openDbRaw(IDB_NAME));
}

async function withStore<T>(
  storeName: StoreNames,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = fn(store);
    let requestResult: T | undefined;
    if (result) {
      result.onsuccess = () => {
        requestResult = result.result as T;
      };
      result.onerror = () => reject(result.error);
    }
    tx.oncomplete = () => resolve(requestResult);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

const VAULT_KEY = "encrypted";

export async function saveEncryptedVault(
  meta: EncryptedVaultMeta
): Promise<void> {
  await withStore("vault", "readwrite", (store) => {
    store.put({ id: VAULT_KEY, ...meta });
  });
}

export async function getEncryptedVault(): Promise<EncryptedVaultMeta | null> {
  const result = await withStore<{ id: string } & EncryptedVaultMeta>(
    "vault",
    "readonly",
    (store) => store.get(VAULT_KEY)
  );
  if (!result) return null;
  const { id: _id, ...meta } = result;
  return meta;
}

export async function deleteEncryptedVault(): Promise<void> {
  await withStore("vault", "readwrite", (store) => {
    store.delete(VAULT_KEY);
  });
}

export async function clearPendingChanges(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending", "readwrite");
    const store = tx.objectStore("pending");
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function wipeLocalVaultState(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["vault", "pending", "conflicts"], "readwrite");
    tx.objectStore("vault").clear();
    tx.objectStore("pending").clear();
    tx.objectStore("conflicts").clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
  await storageLocalRemove([
    STORAGE_KEYS.LOCAL_REVISION,
    STORAGE_KEYS.VAULT_ETAG,
    STORAGE_KEYS.PENDING_CHANGES,
  ]);
}

export async function saveMeta(key: string, value: unknown): Promise<void> {
  await withStore("meta", "readwrite", (store) => {
    store.put({ key, value });
  });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const result = await withStore<{ key: string; value: T }>(
    "meta",
    "readonly",
    (store) => store.get(key)
  );
  return result?.value ?? null;
}

export async function addPendingChange(change: PendingChange): Promise<void> {
  await withStore("pending", "readwrite", (store) => {
    store.put(change);
  });
}

export async function saveVaultAndPending(
  meta: EncryptedVaultMeta,
  change: PendingChange
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["vault", "pending"], "readwrite");
    tx.objectStore("vault").put({ id: VAULT_KEY, ...meta });
    const pending = tx.objectStore("pending");
    pending.clear();
    pending.put(change);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function listPendingChanges(): Promise<PendingChange[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending", "readonly");
    const store = tx.objectStore("pending");
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result as PendingChange[]);
    request.onerror = () => reject(request.error);
  });
}

function latestByCreatedAt<T extends { createdAt: string }>(
  records: T[]
): T | null {
  if (records.length === 0) return null;
  return records.reduce((latest, record) =>
    record.createdAt >= latest.createdAt ? record : latest
  );
}

export async function getLatestPendingChange(): Promise<PendingChange | null> {
  return latestByCreatedAt(await listPendingChanges());
}

export async function backfillPendingOwner(ownerUserId: string | null): Promise<void> {
  if (!ownerUserId) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending", "readwrite");
    const store = tx.objectStore("pending");
    const request = store.getAll();
    request.onsuccess = () => {
      for (const change of request.result as PendingChange[]) {
        if (!change.ownerUserId) {
          store.put({ ...change, ownerUserId });
        }
      }
    };
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function backfillLocalStateOwner(
  ownerUserId: string | null
): Promise<void> {
  if (!ownerUserId) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["vault", "pending", "conflicts"], "readwrite");
    const backfillStore = (
      storeName: "vault" | "pending" | "conflicts"
    ): void => {
      const store = tx.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => {
        for (const record of request.result as Array<Record<string, unknown>>) {
          if (!record.ownerUserId) store.put({ ...record, ownerUserId });
        }
      };
    };
    backfillStore("vault");
    backfillStore("pending");
    backfillStore("conflicts");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function getLocalDataOwnership(): Promise<LocalDataOwnership> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["vault", "pending", "conflicts"], "readonly");
    const vaultRequest = tx.objectStore("vault").get(VAULT_KEY);
    const pendingRequest = tx.objectStore("pending").getAll();
    const conflictRequest = tx.objectStore("conflicts").getAll();
    tx.oncomplete = () => {
      const vault = vaultRequest.result as
        | ({ ownerUserId?: string } & Record<string, unknown>)
        | undefined;
      const pending = pendingRequest.result as PendingChange[];
      const conflicts = conflictRequest.result as ConflictSnapshot[];
      const latestPending = latestByCreatedAt(pending);
      const latestConflict = latestByCreatedAt(conflicts);
      resolve({
        vaultOwnerUserId: vault?.ownerUserId,
        pendingOwnerUserId: latestPending?.ownerUserId,
        conflictOwnerUserId: latestConflict?.ownerUserId,
        hasPending: pending.length > 0,
        hasConflict: conflicts.length > 0,
      });
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function completePendingUpload(
  sentMutationId: string,
  ownerUserId: string | undefined,
  uploadedMeta: EncryptedVaultMeta
): Promise<UploadCompletion> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["vault", "pending"], "readwrite");
    const vaultStore = tx.objectStore("vault");
    const pendingStore = tx.objectStore("pending");
    const vaultRequest = vaultStore.get(VAULT_KEY);
    const pendingRequest = pendingStore.getAll();
    let completion: UploadCompletion = {
      hasNewerPending: false,
      ownerMismatch: false,
    };

    pendingRequest.onsuccess = () => {
      const all = pendingRequest.result as PendingChange[];
      const latest =
        all.length === 0
          ? null
          : all.reduce((value, change) =>
              change.createdAt >= value.createdAt ? change : value
            );
      const current = vaultRequest.result as
        | ({ id: string } & EncryptedVaultMeta)
        | undefined;
      const currentOwner = current?.ownerUserId;
      if (
        ownerUserId &&
        ((currentOwner && currentOwner !== ownerUserId) ||
          (latest?.ownerUserId && latest.ownerUserId !== ownerUserId))
      ) {
        completion = { hasNewerPending: Boolean(latest), ownerMismatch: true };
        tx.abort();
        return;
      }

      pendingStore.clear();
      if (!latest) {
        completion = {
          hasNewerPending: false,
          ownerMismatch: false,
          superseded: true,
        };
        return;
      }
      if (latest.clientMutationId === sentMutationId) {
        vaultStore.put({ id: VAULT_KEY, ...uploadedMeta });
        return;
      }

      const { id: _id, ...currentMeta } = current ?? {
        id: VAULT_KEY,
        ...uploadedMeta,
      };
      const rebased = {
        ...latest,
        baseRevision: uploadedMeta.revision,
      };
      vaultStore.put({
        id: VAULT_KEY,
        ...currentMeta,
        revision: uploadedMeta.revision,
        ownerUserId: ownerUserId ?? currentMeta.ownerUserId,
        updated_at: new Date().toISOString(),
      });
      pendingStore.put(rebased);
      completion = { hasNewerPending: true, ownerMismatch: false };
    };
    pendingRequest.onerror = () => reject(pendingRequest.error);
    vaultRequest.onerror = () => reject(vaultRequest.error);
    tx.oncomplete = () => resolve(completion);
    tx.onerror = () => {
      if (!completion.ownerMismatch) reject(tx.error);
    };
    tx.onabort = () => {
      if (completion.ownerMismatch) resolve(completion);
      else reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    };
  });
}

export async function clearPendingChange(id: string): Promise<void> {
  await withStore("pending", "readwrite", (store) => {
    store.delete(id);
  });
}

export async function saveConflict(snapshot: ConflictSnapshot): Promise<void> {
  await withStore("conflicts", "readwrite", (store) => {
    store.clear();
    store.put(snapshot);
  });
}

export async function saveConflictState(
  meta: EncryptedVaultMeta,
  snapshot: ConflictSnapshot
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["vault", "pending", "conflicts"], "readwrite");
    tx.objectStore("vault").put({ id: VAULT_KEY, ...meta });
    tx.objectStore("pending").clear();
    const conflicts = tx.objectStore("conflicts");
    conflicts.clear();
    conflicts.put(snapshot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function saveRemoteDeletionConflict(
  snapshot: ConflictSnapshot
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["pending", "conflicts"], "readwrite");
    tx.objectStore("pending").clear();
    const conflicts = tx.objectStore("conflicts");
    conflicts.clear();
    conflicts.put(snapshot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function getLatestConflict(): Promise<ConflictSnapshot | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("conflicts", "readonly");
    const store = tx.objectStore("conflicts");
    const request = store.getAll();
    request.onsuccess = () => {
      const all = request.result as ConflictSnapshot[];
      resolve(latestByCreatedAt(all));
    };
    request.onerror = () => reject(request.error);
  });
}

export async function clearConflictIfMatch(
  conflictId: string,
  ownerUserId: string | undefined
): Promise<boolean> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("conflicts", "readwrite");
    const store = tx.objectStore("conflicts");
    const request = store.getAll();
    let cleared = false;
    request.onsuccess = () => {
      const latest = latestByCreatedAt(request.result as ConflictSnapshot[]);
      if (
        latest?.id === conflictId &&
        latest.ownerUserId === ownerUserId
      ) {
        store.clear();
        cleared = true;
      }
    };
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => resolve(cleared);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function clearPendingIfConflictMatches(
  conflictId: string,
  ownerUserId: string | undefined
): Promise<boolean> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["pending", "conflicts"], "readwrite");
    const pending = tx.objectStore("pending");
    const request = tx.objectStore("conflicts").getAll();
    let matched = false;
    request.onsuccess = () => {
      const latest = latestByCreatedAt(request.result as ConflictSnapshot[]);
      if (latest?.id === conflictId && latest.ownerUserId === ownerUserId) {
        pending.clear();
        matched = true;
      }
    };
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => resolve(matched);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function clearConflicts(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("conflicts", "readwrite");
    const store = tx.objectStore("conflicts");
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export async function getPendingChangeCount(): Promise<number> {
  const pending = await listPendingChanges();
  return pending.length;
}
