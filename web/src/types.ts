export type KdfAlgorithm = "pbkdf2-sha256" | "argon2id";

export type KdfDescriptor = {
  algorithm: KdfAlgorithm;
  iterations: number;
  memory_kib: number | null;
  parallelism: number | null;
  salt: string;
};

export type UserResponse = {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  kdf: KdfDescriptor;
};

export type AuthTokensResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

export type RemoteVault = {
  encrypted_vault: string;
  wrapped_vault_key: string | null;
  vault_version: number;
  revision: number;
  recovery_wrapped_vault_key?: string | null;
  recovery_salt?: string | null;
  recovery_kdf_algorithm?: string | null;
  recovery_kdf_iterations?: number | null;
};

export type VaultItem = {
  id: string;
  type: string;
  [key: string]: unknown;
};

export type VaultDocument = {
  version: number;
  items: VaultItem[];
  [key: string]: unknown;
};

export type RecoveryFields = {
  recovery_wrapped_vault_key: string;
  recovery_salt: string;
  recovery_kdf_algorithm: string;
  recovery_kdf_iterations: number;
};

export type VaultPutBody = {
  encrypted_vault: string;
  wrapped_vault_key: string;
  vault_version: number;
  base_revision: number;
  client_mutation_id: string;
  recovery_wrapped_vault_key?: string;
  recovery_salt?: string;
  recovery_kdf_algorithm?: string;
  recovery_kdf_iterations?: number;
};

export const VAULT_VERSION = 1;
export const TOMBSTONE_RETENTION_DAYS = 90;
export const PASSWORD_MIN_LENGTH = 12;
