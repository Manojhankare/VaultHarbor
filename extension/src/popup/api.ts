import { notifyVaultLocked } from "../shared/vault-lock-notify";
import type {
  BackgroundRequest,
  BackgroundResponse,
  VaultDataChangedEvent,
  VaultDataChangedReason,
} from "../shared/messages";

export async function bg<T = unknown>(
  message: BackgroundRequest
): Promise<
  | { ok: true; data?: T; error?: undefined; code?: undefined }
  | Extract<BackgroundResponse, { ok: false }>
> {
  const res = (await chrome.runtime.sendMessage(message)) as
    | { ok: true; data?: T; error?: undefined; code?: undefined }
    | Extract<BackgroundResponse, { ok: false }>;
  if (!res.ok && res.code === "VAULT_LOCKED") {
    notifyVaultLocked();
  }
  return res;
}

export async function notifyVaultDataChanged(
  reason: VaultDataChangedReason
): Promise<void> {
  const event: VaultDataChangedEvent = {
    type: "VAULT_DATA_CHANGED",
    target: "extension-pages",
    reason,
  };
  try {
    await chrome.runtime.sendMessage(event);
  } catch {
    // No other extension page is currently listening.
  }
}
