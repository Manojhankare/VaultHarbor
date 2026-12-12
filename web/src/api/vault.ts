import { ApiError, apiRequest } from "./client";
import { loadSession } from "../session";
import type { RemoteVault, VaultPutBody } from "../types";

function token(): string {
  const session = loadSession();
  if (!session) throw new Error("Sign in required.");
  return session.accessToken;
}

export async function fetchVault(): Promise<RemoteVault | null> {
  try {
    const data = await apiRequest<{ vault: RemoteVault }>("/api/v1/vault", {
      accessToken: token(),
    });
    return data.vault;
  } catch (err) {
    if (err instanceof ApiError && err.code === "VAULT_NOT_FOUND") return null;
    throw err;
  }
}

export async function putVault(body: VaultPutBody): Promise<RemoteVault> {
  const data = await apiRequest<{ vault: RemoteVault }>("/api/v1/vault", {
    method: "PUT",
    accessToken: token(),
    body,
  });
  return data.vault;
}
