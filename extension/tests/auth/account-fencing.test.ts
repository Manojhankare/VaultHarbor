import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  me: vi.fn(),
  getUserId: vi.fn(),
  getLocalDataOwnership: vi.fn(),
  wipeLocalVaultState: vi.fn(),
  saveTokens: vi.fn(),
  saveUserProfile: vi.fn(),
  invalidateSyncSession: vi.fn(),
  flushPendingEncryptedVault: vi.fn(),
}));

vi.mock("../../src/api/client", () => ({ configureAuthHandlers: vi.fn() }));
vi.mock("../../src/api/auth-api", () => ({
  login: mocks.login,
  me: mocks.me,
  createDefaultKdf: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}));
vi.mock("../../src/auth/tokens", () => ({
  clearTokens: vi.fn(),
  getAccessToken: vi.fn(),
  getRefreshToken: vi.fn(),
  getUserEmail: vi.fn(),
  getUserId: mocks.getUserId,
  isAuthenticated: vi.fn(),
  saveTokens: mocks.saveTokens,
  saveUserProfile: mocks.saveUserProfile,
}));
vi.mock("../../src/devices/device", () => ({
  registerDeviceIfNeeded: vi.fn(),
}));
vi.mock("../../src/sync/sync", () => ({
  downloadAndCacheVault: vi.fn(),
  flushPendingEncryptedVault: mocks.flushPendingEncryptedVault,
  invalidateSyncSession: mocks.invalidateSyncSession,
}));
vi.mock("../../src/vault/vault", () => ({ lockVault: vi.fn() }));
vi.mock("../../src/vault/storage", () => ({
  getLocalDataOwnership: mocks.getLocalDataOwnership,
  wipeLocalVaultState: mocks.wipeLocalVaultState,
}));

import { loginAccount } from "../../src/auth/auth";

describe("account fencing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.login.mockResolvedValue({
      access_token: "temporary-access",
      refresh_token: "refresh",
      expires_in: 3600,
    });
    mocks.me.mockResolvedValue({
      user: { id: "user-b", email: "b@example.com", kdf: {} },
    });
    mocks.getUserId.mockResolvedValue("user-a");
    mocks.getLocalDataOwnership.mockResolvedValue({
      vaultOwnerUserId: "user-a",
      hasPending: false,
      hasConflict: false,
    });
    mocks.flushPendingEncryptedVault.mockResolvedValue(true);
  });

  it("identifies the target account before replacing active tokens", async () => {
    await loginAccount("b@example.com", "password");
    expect(mocks.me.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.saveTokens.mock.invocationCallOrder[0]!
    );
    expect(mocks.wipeLocalVaultState).toHaveBeenCalledOnce();
  });

  it("retains another account's pending vault and aborts the switch", async () => {
    mocks.getLocalDataOwnership.mockResolvedValue({
      vaultOwnerUserId: "user-a",
      pendingOwnerUserId: "user-a",
      hasPending: true,
      hasConflict: false,
    });
    await expect(
      loginAccount("b@example.com", "password")
    ).rejects.toMatchObject({ code: "PENDING_ACCOUNT_MISMATCH" });
    expect(mocks.saveTokens).not.toHaveBeenCalled();
    expect(mocks.invalidateSyncSession).not.toHaveBeenCalled();
  });

  it("retains another account's durable conflict and aborts the switch", async () => {
    mocks.getLocalDataOwnership.mockResolvedValue({
      vaultOwnerUserId: "user-a",
      conflictOwnerUserId: "user-a",
      hasPending: false,
      hasConflict: true,
    });
    await expect(
      loginAccount("b@example.com", "password")
    ).rejects.toMatchObject({ code: "PENDING_ACCOUNT_MISMATCH" });
    expect(mocks.saveTokens).not.toHaveBeenCalled();
    expect(mocks.wipeLocalVaultState).not.toHaveBeenCalled();
  });
});
