import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/shared/errors";

const mocks = vi.hoisted(() => ({
  putVault: vi.fn(),
  getVault: vi.fn(),
  getEncryptedVault: vi.fn(),
  saveEncryptedVault: vi.fn(),
  saveConflict: vi.fn(),
  clearPendingChanges: vi.fn(),
  addPendingChange: vi.fn(),
  getLatestPendingChange: vi.fn(),
  saveVaultAndPending: vi.fn(),
  completePendingUpload: vi.fn(),
  saveConflictState: vi.fn(),
  getPendingChangeCount: vi.fn(),
  requireUnlockedVault: vi.fn(),
  encryptCurrentVault: vi.fn(),
  decryptVault: vi.fn(),
  encryptVault: vi.fn(),
  getSyncState: vi.fn(),
  saveRemoteDeletionConflict: vi.fn(),
  wipeLocalVaultState: vi.fn(),
}));

vi.mock("../../src/auth/tokens", () => ({
  getAccessToken: vi.fn().mockResolvedValue("token"),
  getUserId: vi.fn().mockResolvedValue("user-1"),
}));
vi.mock("../../src/devices/device", () => ({
  getDeviceId: vi.fn().mockResolvedValue("device-1"),
}));
vi.mock("../../src/api/vault-api", () => ({
  putVault: mocks.putVault,
  getVault: mocks.getVault,
}));
vi.mock("../../src/api/sync-api", () => ({
  getSyncState: mocks.getSyncState,
}));
vi.mock("../../src/background/session-key", () => ({
  rehydrateDek: vi.fn().mockResolvedValue({}),
}));
vi.mock("../../src/vault/crypto", () => ({
  decryptVault: mocks.decryptVault,
  encryptVault: mocks.encryptVault,
}));
vi.mock("../../src/vault/vault", () => ({
  encryptCurrentVault: mocks.encryptCurrentVault,
  getDecryptedVault: vi.fn().mockResolvedValue({ version: 1, items: [] }),
  getWrappedKeyCache: vi.fn().mockReturnValue("wrap"),
  loadDecryptedFromStorage: vi.fn(),
  lockVault: vi.fn(),
  requireUnlockedVault: mocks.requireUnlockedVault,
  setDecryptedVault: vi.fn(),
  setWrappedKeyCache: vi.fn(),
}));
vi.mock("../../src/vault/storage", () => ({
  getEncryptedVault: mocks.getEncryptedVault,
  saveEncryptedVault: mocks.saveEncryptedVault,
  saveConflict: mocks.saveConflict,
  saveConflictState: mocks.saveConflictState,
  saveRemoteDeletionConflict: mocks.saveRemoteDeletionConflict,
  clearConflictIfMatch: vi.fn().mockResolvedValue(true),
  clearPendingIfConflictMatches: vi.fn().mockResolvedValue(true),
  getLatestConflict: vi.fn().mockResolvedValue(null),
  clearConflicts: vi.fn(),
  getPendingChangeCount: mocks.getPendingChangeCount,
  addPendingChange: mocks.addPendingChange,
  listPendingChanges: vi.fn().mockResolvedValue([]),
  getLatestPendingChange: mocks.getLatestPendingChange,
  saveVaultAndPending: mocks.saveVaultAndPending,
  completePendingUpload: mocks.completePendingUpload,
  clearPendingChanges: mocks.clearPendingChanges,
  wipeLocalVaultState: mocks.wipeLocalVaultState,
}));

import {
  downloadAndCacheVault,
  persistAndScheduleVaultUpload,
  syncNow,
  uploadVault,
  withUploadsSuspended,
} from "../../src/sync/sync";

const emptyVault = { version: 1, items: [] };
const payload = {
  encrypted_vault: "enc",
  wrapped_vault_key: "wrap",
  vault_version: 1,
};

describe("upload coordinator", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    let stored = {
      ...payload,
      revision: 1,
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    let latestPending: {
      id: string;
      payload: string;
      baseRevision: number;
      clientMutationId: string;
      createdAt: string;
      ownerUserId: string;
    } | null = null;
    mocks.getEncryptedVault.mockImplementation(async () => stored);
    mocks.saveEncryptedVault.mockImplementation(async (next) => {
      stored = next;
    });
    mocks.getLatestPendingChange.mockImplementation(async () => latestPending);
    mocks.saveVaultAndPending.mockImplementation(async (meta, pending) => {
      stored = meta;
      latestPending = pending;
    });
    mocks.completePendingUpload.mockImplementation(
      async (mutationId, _owner, meta) => {
        stored = meta;
        if (latestPending?.clientMutationId === mutationId) latestPending = null;
        return { hasNewerPending: false, ownerMismatch: false };
      }
    );
    mocks.encryptCurrentVault.mockResolvedValue(payload);
    mocks.requireUnlockedVault.mockResolvedValue(emptyVault);
    mocks.decryptVault.mockResolvedValue(JSON.stringify(emptyVault));
    mocks.encryptVault.mockResolvedValue("encrypted-empty");
    mocks.getPendingChangeCount.mockResolvedValue(0);
  });

  it("serializes overlapping uploads and refreshes the base revision", async () => {
    let finishFirst!: (value: unknown) => void;
    mocks.putVault
      .mockImplementationOnce(
        () => new Promise((resolve) => {
          finishFirst = resolve;
        })
      )
      .mockResolvedValueOnce({
        vault: { ...payload, revision: 3 },
      });

    const first = uploadVault("token");
    const second = uploadVault("token");
    await vi.waitFor(() => expect(mocks.putVault).toHaveBeenCalledTimes(1));
    finishFirst({ vault: { ...payload, revision: 2 } });
    await Promise.all([first, second]);

    expect(mocks.putVault.mock.calls.map(([, request]) => request.base_revision))
      .toEqual([1, 2]);
  });

  it("auto-resolves a 409 when decrypted vault contents match", async () => {
    mocks.putVault.mockRejectedValueOnce(
      new ApiError(409, "VAULT_REVISION_CONFLICT", "Conflict")
    );
    mocks.getVault.mockResolvedValueOnce({
      vault: { ...payload, revision: 2 },
      notModified: false,
      etag: "etag-2",
    });

    await expect(uploadVault("token")).resolves.toBe(2);
    expect(mocks.saveConflictState).not.toHaveBeenCalled();
    expect(mocks.completePendingUpload).toHaveBeenCalled();
  });

  it("keeps a real item difference for user conflict resolution", async () => {
    mocks.putVault.mockRejectedValueOnce(
      new ApiError(409, "VAULT_REVISION_CONFLICT", "Conflict")
    );
    mocks.getVault.mockResolvedValueOnce({
      vault: { ...payload, revision: 2 },
      notModified: false,
    });
    mocks.decryptVault.mockResolvedValueOnce(JSON.stringify({
      version: 1,
      items: [{
        id: "remote-only",
        type: "login",
        name: "Remote",
        uri: "https://remote.example",
        username: "u",
        password: "p",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      }],
    }));

    await expect(uploadVault("token")).rejects.toMatchObject({
      code: "VAULT_REVISION_CONFLICT",
    });
    expect(mocks.saveConflictState).toHaveBeenCalledTimes(1);
  });

  it("coalesces quick local mutations into one PUT", async () => {
    vi.useFakeTimers();
    mocks.putVault.mockResolvedValue({
      vault: { ...payload, revision: 2 },
    });

    await persistAndScheduleVaultUpload();
    await persistAndScheduleVaultUpload();
    await vi.advanceTimersByTimeAsync(300);
    await vi.runAllTimersAsync();

    expect(mocks.putVault).toHaveBeenCalledTimes(1);
  });

  it("reuses the durable mutation ID after a timeout", async () => {
    mocks.putVault
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({ vault: { ...payload, revision: 2 } });

    await expect(uploadVault("token")).rejects.toThrow();
    await expect(uploadVault("token")).resolves.toBe(2);

    expect(mocks.putVault.mock.calls[0]![1].client_mutation_id).toBe(
      mocks.putVault.mock.calls[1]![1].client_mutation_id
    );
  });

  it("opens a conflict when an idempotent response contains newer ciphertext", async () => {
    mocks.putVault.mockResolvedValueOnce({
      vault: { ...payload, encrypted_vault: "server-newer", revision: 3 },
    });
    mocks.decryptVault.mockResolvedValueOnce(JSON.stringify({
      version: 1,
      items: [{
        id: "remote",
        type: "login",
        name: "Remote",
        uri: "https://remote.example",
        username: "u",
        password: "p",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      }],
    }));

    await expect(uploadVault("token")).rejects.toMatchObject({
      code: "VAULT_REVISION_CONFLICT",
    });
    expect(mocks.completePendingUpload).not.toHaveBeenCalled();
    expect(mocks.saveConflictState).toHaveBeenCalledOnce();
  });

  it("does not apply a poll response over a newly pending local save", async () => {
    let finishFetch!: (value: unknown) => void;
    mocks.getVault.mockImplementationOnce(
      () => new Promise((resolve) => {
        finishFetch = resolve;
      })
    );
    const download = downloadAndCacheVault("token");
    await vi.waitFor(() => expect(mocks.getVault).toHaveBeenCalledOnce());
    mocks.getPendingChangeCount.mockResolvedValue(1);
    finishFetch({
      vault: { ...payload, encrypted_vault: "remote", revision: 2 },
      notModified: false,
    });
    await download;

    expect(mocks.saveEncryptedVault).not.toHaveBeenCalled();
  });

  it("creates a resolvable conflict when a 409 discovers remote deletion", async () => {
    mocks.putVault.mockRejectedValueOnce(
      new ApiError(409, "VAULT_REVISION_CONFLICT", "Conflict")
    );
    mocks.getVault.mockResolvedValueOnce({
      vault: null,
      notFound: true,
      notModified: false,
    });

    await expect(uploadVault("token")).rejects.toMatchObject({
      code: "VAULT_REVISION_CONFLICT",
    });
    expect(mocks.saveRemoteDeletionConflict).toHaveBeenCalledWith(
      expect.objectContaining({
        remoteDeleted: true,
        remoteRevision: 0,
        ownerUserId: "user-1",
      })
    );
  });

  it("polling applies a remote deletion even though its revision is zero", async () => {
    mocks.getSyncState.mockResolvedValueOnce({
      has_vault: false,
      current_revision: 0,
      vault_version: null,
      changes: [],
      has_more: false,
    });
    mocks.getVault.mockResolvedValueOnce({
      vault: null,
      notFound: true,
      notModified: false,
    });

    await syncNow();

    expect(mocks.getVault).toHaveBeenCalled();
    expect(mocks.wipeLocalVaultState).toHaveBeenCalled();
  });

  it("waits for an in-flight upload before entering the reset fence", async () => {
    let finishPut!: (value: unknown) => void;
    mocks.putVault.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishPut = resolve;
        })
    );
    const upload = uploadVault("token");
    await vi.waitFor(() => expect(mocks.putVault).toHaveBeenCalledOnce());
    const resetWork = vi.fn().mockResolvedValue(undefined);
    const fenced = withUploadsSuspended(resetWork);
    await Promise.resolve();
    expect(resetWork).not.toHaveBeenCalled();

    finishPut({ vault: { ...payload, revision: 2 } });
    await expect(upload).rejects.toMatchObject({
      code: "PENDING_ACCOUNT_MISMATCH",
    });
    await fenced;
    expect(resetWork).toHaveBeenCalledOnce();
  });
});
