import { putVault } from "../api/vault";
import { createRecoveryWrap } from "../crypto/recovery";
import {
  decryptVault,
  deriveKek,
  encryptVault,
  generateDek,
  unwrapDek,
  wrapDek,
} from "../crypto/vault-crypto";
import type { KdfDescriptor, RecoveryFields, RemoteVault, VaultDocument, VaultPutBody } from "../types";
import { parseVault, pruneTombstones, serializeVault } from "./codec";

export type OpenVault = {
  document: VaultDocument;
  dek: CryptoKey;
  wrappedVaultKey: string;
  revision: number;
  recovery: RecoveryFields | null;
  conflict: boolean;
};

export function recoveryFromRemote(remote: RemoteVault): RecoveryFields | null {
  const wrapped = remote.recovery_wrapped_vault_key;
  const salt = remote.recovery_salt;
  const algorithm = remote.recovery_kdf_algorithm;
  const iterations = remote.recovery_kdf_iterations;
  if (!wrapped || !salt || !algorithm || !iterations) return null;
  return {
    recovery_wrapped_vault_key: wrapped,
    recovery_salt: salt,
    recovery_kdf_algorithm: algorithm,
    recovery_kdf_iterations: iterations,
  };
}

export function buildPutBody(
  encryptedVault: string,
  wrappedVaultKey: string,
  baseRevision: number,
  recovery: RecoveryFields | null
): VaultPutBody {
  const body: VaultPutBody = {
    encrypted_vault: encryptedVault,
    wrapped_vault_key: wrappedVaultKey,
    vault_version: 1,
    base_revision: baseRevision,
    client_mutation_id: crypto.randomUUID(),
  };
  if (recovery) {
    body.recovery_wrapped_vault_key = recovery.recovery_wrapped_vault_key;
    body.recovery_salt = recovery.recovery_salt;
    body.recovery_kdf_algorithm = recovery.recovery_kdf_algorithm;
    body.recovery_kdf_iterations = recovery.recovery_kdf_iterations;
  }
  return body;
}

function assertPbkdf2(kdf: KdfDescriptor): void {
  if (kdf.algorithm !== "pbkdf2-sha256") {
    throw new Error(
      "This account uses a key derivation this site cannot unlock. Open the vault in the extension."
    );
  }
}

export async function unlockExisting(
  masterPassword: string,
  kdf: KdfDescriptor,
  remote: RemoteVault
): Promise<OpenVault> {
  assertPbkdf2(kdf);
  if (!remote.wrapped_vault_key) {
    throw new Error("This vault has no wrapped key. Open it in the extension.");
  }
  try {
    const kek = await deriveKek(masterPassword, kdf);
    const dek = await unwrapDek(kek, remote.wrapped_vault_key);
    const json = await decryptVault(dek, remote.encrypted_vault);
    return {
      document: pruneTombstones(parseVault(json)),
      dek,
      wrappedVaultKey: remote.wrapped_vault_key,
      revision: remote.revision,
      recovery: recoveryFromRemote(remote),
      conflict: false,
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("This ")) throw err;
    throw new Error("Incorrect master password.");
  }
}

export async function createNewVault(
  masterPassword: string,
  kdf: KdfDescriptor
): Promise<{ open: OpenVault; recoveryKey: string }> {
  assertPbkdf2(kdf);
  const kek = await deriveKek(masterPassword, kdf);
  const dek = await generateDek();
  const wrappedVaultKey = await wrapDek(kek, dek);
  const recoveryWrap = await createRecoveryWrap(dek);
  const document = { version: 1, items: [] };
  const encrypted = await encryptVault(dek, serializeVault(document));
  const recovery: RecoveryFields = {
    recovery_wrapped_vault_key: recoveryWrap.recovery_wrapped_vault_key,
    recovery_salt: recoveryWrap.recovery_salt,
    recovery_kdf_algorithm: recoveryWrap.recovery_kdf_algorithm,
    recovery_kdf_iterations: recoveryWrap.recovery_kdf_iterations,
  };
  const saved = await putVault(buildPutBody(encrypted, wrappedVaultKey, 0, recovery));
  return {
    recoveryKey: recoveryWrap.recoveryKeyDisplay,
    open: {
      document,
      dek,
      wrappedVaultKey,
      revision: saved.revision,
      recovery: recoveryFromRemote(saved) ?? recovery,
      conflict: false,
    },
  };
}

async function putOpen(
  open: OpenVault,
  document: VaultDocument,
  recovery: RecoveryFields | null
): Promise<OpenVault> {
  if (open.conflict) {
    throw new Error("This vault changed somewhere else. Reload it before saving.");
  }
  const encrypted = await encryptVault(open.dek, serializeVault(document));
  const saved = await putVault(buildPutBody(encrypted, open.wrappedVaultKey, open.revision, recovery));
  if (saved.wrapped_vault_key && saved.wrapped_vault_key !== open.wrappedVaultKey) {
    throw new Error("The vault key changed on another device. Lock and unlock again.");
  }
  return {
    ...open,
    document,
    revision: saved.revision,
    recovery: recoveryFromRemote(saved) ?? recovery,
    conflict: false,
  };
}

export async function saveDocument(open: OpenVault, document: VaultDocument): Promise<OpenVault> {
  return putOpen(open, document, open.recovery);
}

/** Replace the recovery wrap. The previous key stops working only after this save succeeds. */
export async function saveRecovery(open: OpenVault, recovery: RecoveryFields): Promise<OpenVault> {
  return putOpen(open, open.document, recovery);
}

export async function reloadDocument(open: OpenVault, remote: RemoteVault): Promise<OpenVault> {
  if (!remote.wrapped_vault_key) {
    throw new Error("This vault has no wrapped key. Open it in the extension.");
  }
  if (remote.wrapped_vault_key !== open.wrappedVaultKey) {
    throw new Error("The vault key changed on another device. Lock and unlock again.");
  }
  const json = await decryptVault(open.dek, remote.encrypted_vault);
  return {
    ...open,
    document: pruneTombstones(parseVault(json)),
    revision: remote.revision,
    recovery: recoveryFromRemote(remote),
    conflict: false,
  };
}
