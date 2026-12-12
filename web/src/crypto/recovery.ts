/** Recovery-key wrap. Same Crockford key and PBKDF2 parameters as the extension. */

import { deriveKek, wrapDek } from "./vault-crypto";
import type { KdfDescriptor } from "../types";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTUVWXYZ";
const RECOVERY_KDF_ITERATIONS = 600_000;

export type RecoveryWrap = {
  recoveryKeyDisplay: string;
  recovery_wrapped_vault_key: string;
  recovery_salt: string;
  recovery_kdf_algorithm: "pbkdf2-sha256";
  recovery_kdf_iterations: number;
};

function encodeCrockford128(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  let encoded = "";
  for (let i = 0; i < 26; i++) {
    encoded = CROCKFORD[Number(value & 31n)] + encoded;
    value >>= 5n;
  }
  return encoded.slice(0, 25);
}

function formatRecoveryKey(normalized: string): string {
  const parts: string[] = [];
  for (let i = 0; i < 25; i += 5) {
    parts.push(normalized.slice(i, i + 5));
  }
  return parts.join("-");
}

function generateRecoveryKey(): { display: string; normalized: string } {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const normalized = encodeCrockford128(bytes);
  return { display: formatRecoveryKey(normalized), normalized };
}

function randomRecoverySalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let salt = "";
  for (const b of bytes) {
    salt += String.fromCharCode(b);
  }
  return btoa(salt);
}

async function deriveRecoveryKek(
  normalizedKey: string,
  salt: string
): Promise<CryptoKey> {
  const kdf: KdfDescriptor = {
    algorithm: "pbkdf2-sha256",
    iterations: RECOVERY_KDF_ITERATIONS,
    memory_kib: null,
    parallelism: null,
    salt,
  };
  return deriveKek(normalizedKey, kdf);
}

export async function createRecoveryWrap(dek: CryptoKey): Promise<RecoveryWrap> {
  const { display, normalized } = generateRecoveryKey();
  const recovery_salt = randomRecoverySalt();
  const kek = await deriveRecoveryKek(normalized, recovery_salt);
  const recovery_wrapped_vault_key = await wrapDek(kek, dek);
  return {
    recoveryKeyDisplay: display,
    recovery_wrapped_vault_key,
    recovery_salt,
    recovery_kdf_algorithm: "pbkdf2-sha256",
    recovery_kdf_iterations: RECOVERY_KDF_ITERATIONS,
  };
}
