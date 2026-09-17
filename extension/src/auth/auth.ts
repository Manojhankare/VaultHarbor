import { configureAuthHandlers } from "../api/client";
import * as authApi from "../api/auth-api";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getUserEmail,
  getUserId,
  isAuthenticated,
  saveTokens,
  saveUserProfile,
} from "./tokens";
import { registerDeviceIfNeeded } from "../devices/device";
import {
  downloadAndCacheVault,
  flushPendingEncryptedVault,
  invalidateSyncSession,
} from "../sync/sync";
import { lockVault } from "../vault/vault";
import {
  getLocalDataOwnership,
  wipeLocalVaultState,
} from "../vault/storage";
import { ExtensionError } from "../shared/errors";
import { withVaultStateLock } from "../vault/mutation-coordinator";

let authGeneration = 0;

function invalidateAuthSession(): void {
  authGeneration += 1;
  invalidateSyncSession();
}

export function initAuthClient(): void {
  configureAuthHandlers({
    getRefreshToken,
    onTokensRefreshed: async (access, refresh, expiresIn) => {
      await saveTokens(access, refresh, expiresIn);
    },
    onAuthFailure: async () => {
      invalidateAuthSession();
      await lockVault();
      await clearTokens();
    },
    getAuthContext: async () => ({
      ownerUserId: await getUserId(),
      generation: authGeneration,
    }),
    isAuthContextCurrent: async (context) =>
      context.generation === authGeneration &&
      context.ownerUserId === (await getUserId()),
  });
}

export async function registerAccount(
  email: string,
  password: string
): Promise<void> {
  const kdf = authApi.createDefaultKdf();
  await authApi.register({ email, password, kdf });
  await loginAccount(email, password);
}

export async function loginAccount(
  email: string,
  password: string
): Promise<void> {
  const tokens = await authApi.login({ email, password });
  const accessToken = tokens.access_token;
  const { user } = await authApi.me(accessToken);
  await withVaultStateLock(async () => {
    const currentUserId = await getUserId();
    const ownership = await getLocalDataOwnership();
    const blockedByPending =
      ownership.hasPending &&
      ownership.pendingOwnerUserId !== user.id;
    const blockedByConflict =
      ownership.hasConflict &&
      ownership.conflictOwnerUserId !== user.id;
    if (blockedByPending || blockedByConflict) {
      throw new ExtensionError(
        "PENDING_ACCOUNT_MISMATCH",
        "Sync or resolve the original account before switching accounts."
      );
    }

    invalidateAuthSession();
    const durableOwner = ownership.vaultOwnerUserId ?? currentUserId;
    if (durableOwner !== user.id && !ownership.hasPending && !ownership.hasConflict) {
      await lockVault();
      await wipeLocalVaultState();
    }
    await saveTokens(tokens.access_token, tokens.refresh_token, tokens.expires_in);
    await saveUserProfile(user.id, user.email, user.kdf);
  });

  await registerDeviceIfNeeded(accessToken);
  const pendingFlushed = await flushPendingEncryptedVault(accessToken, user.id);
  if (pendingFlushed) {
    await downloadAndCacheVault(accessToken);
  }
}

async function performLogout(): Promise<void> {
  invalidateAuthSession();
  const accessToken = await getAccessToken();
  const refreshToken = await getRefreshToken();
  if (accessToken) {
    try {
      await authApi.logout(accessToken, { refresh_token: refreshToken ?? undefined });
    } catch {
      // proceed with local cleanup
    }
  }
  await lockVault();
  await clearTokens();
}

export async function logoutAccount(options?: {
  stateLockHeld?: boolean;
}): Promise<void> {
  if (options?.stateLockHeld) return performLogout();
  return withVaultStateLock(performLogout);
}

export async function getAuthState(): Promise<{
  authenticated: boolean;
  email: string | null;
}> {
  const authenticated = await isAuthenticated();
  const email = authenticated ? await getUserEmail() : null;
  return { authenticated, email };
}

export { getAccessToken, isAuthenticated };
