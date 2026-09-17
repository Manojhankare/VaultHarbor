import { beforeAll, describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import {
  completePendingUpload,
  getEncryptedVault,
  getLatestPendingChange,
  saveVaultAndPending,
  saveConflict,
  getLatestConflict,
  clearConflictIfMatch,
  getLocalDataOwnership,
  wipeLocalVaultState,
} from "../../src/vault/storage";
import { IDB_NAME } from "../../src/shared/constants";

const meta = (ciphertext: string, revision: number) => ({
  encrypted_vault: ciphertext,
  wrapped_vault_key: "wrap",
  vault_version: 1,
  revision,
  ownerUserId: "user-1",
  updated_at: "2026-09-17T00:00:00.000Z",
});

describe("pending upload compare-and-swap", () => {
  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase(IDB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
  });

  it("preserves and rebases a newer pending mutation", async () => {
    await saveVaultAndPending(meta("old", 1), {
      id: "local-vault",
      payload: JSON.stringify({ encrypted_vault: "old" }),
      baseRevision: 1,
      clientMutationId: "old-id",
      createdAt: "2026-09-17T00:00:00.000Z",
      ownerUserId: "user-1",
    });
    await saveVaultAndPending(meta("new", 1), {
      id: "local-vault",
      payload: JSON.stringify({ encrypted_vault: "new" }),
      baseRevision: 1,
      clientMutationId: "new-id",
      createdAt: "2026-09-17T00:00:01.000Z",
      ownerUserId: "user-1",
    });

    const result = await completePendingUpload(
      "old-id",
      "user-1",
      meta("old", 2)
    );

    expect(result).toEqual({ hasNewerPending: true, ownerMismatch: false });
    expect(await getLatestPendingChange()).toMatchObject({
      clientMutationId: "new-id",
      baseRevision: 2,
    });
    expect(await getEncryptedVault()).toMatchObject({
      encrypted_vault: "new",
      revision: 2,
    });
  });

  it("does not clear pending data for another owner", async () => {
    await saveVaultAndPending(meta("owned", 2), {
      id: "local-vault",
      payload: JSON.stringify({ encrypted_vault: "owned" }),
      baseRevision: 2,
      clientMutationId: "owner-id",
      createdAt: "2026-09-17T00:00:02.000Z",
      ownerUserId: "user-1",
    });
    await expect(
      completePendingUpload("owner-id", "user-2", {
        ...meta("other", 3),
        ownerUserId: "user-2",
      })
    ).resolves.toMatchObject({ ownerMismatch: true });
    expect(await getLatestPendingChange()).toMatchObject({
      clientMutationId: "owner-id",
      ownerUserId: "user-1",
    });
  });

  it("selects the newest conflict by creation time and rejects stale clears", async () => {
    await saveConflict({
      id: "z-old",
      localVault: "{}",
      remoteVault: "old",
      localRevision: 1,
      remoteRevision: 2,
      createdAt: "2026-09-17T00:00:00.000Z",
      ownerUserId: "user-1",
    });
    await saveConflict({
      id: "a-new",
      localVault: "{}",
      remoteVault: "new",
      localRevision: 2,
      remoteRevision: 3,
      createdAt: "2026-09-17T00:00:03.000Z",
      ownerUserId: "user-1",
    });

    expect(await getLatestConflict()).toMatchObject({ id: "a-new" });
    await expect(clearConflictIfMatch("z-old", "user-1")).resolves.toBe(false);
    expect(await getLatestConflict()).toMatchObject({ id: "a-new" });
    await expect(clearConflictIfMatch("a-new", "user-1")).resolves.toBe(true);
  });

  it("reports account ownership for durable conflict state", async () => {
    await saveConflict({
      id: "owned-conflict",
      localVault: "{}",
      remoteVault: "remote",
      localRevision: 1,
      remoteRevision: 2,
      createdAt: "2026-09-17T00:00:04.000Z",
      ownerUserId: "user-1",
    });
    await expect(getLocalDataOwnership()).resolves.toMatchObject({
      vaultOwnerUserId: "user-1",
      conflictOwnerUserId: "user-1",
      hasConflict: true,
    });
  });

  it("atomically clears vault, pending, and conflict records", async () => {
    await saveVaultAndPending(meta("wipe", 4), {
      id: "local-vault",
      payload: JSON.stringify({ encrypted_vault: "wipe" }),
      baseRevision: 4,
      clientMutationId: "wipe-id",
      createdAt: "2026-09-17T00:00:05.000Z",
      ownerUserId: "user-1",
    });
    await saveConflict({
      id: "wipe-conflict",
      localVault: "{}",
      remoteVault: "remote",
      localRevision: 4,
      remoteRevision: 5,
      createdAt: "2026-09-17T00:00:06.000Z",
      ownerUserId: "user-1",
    });

    await wipeLocalVaultState();

    expect(await getEncryptedVault()).toBeNull();
    expect(await getLatestPendingChange()).toBeNull();
    expect(await getLatestConflict()).toBeNull();
  });
});
