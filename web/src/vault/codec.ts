import { TOMBSTONE_RETENTION_DAYS, VAULT_VERSION } from "../types";
import type { VaultDocument, VaultItem } from "../types";

export function createEmptyVault(): VaultDocument {
  return { version: VAULT_VERSION, items: [] };
}

export function serializeVault(vault: VaultDocument): string {
  return JSON.stringify(vault);
}

export function parseVault(json: string): VaultDocument {
  const parsed = JSON.parse(json) as VaultDocument;
  if (typeof parsed.version !== "number" || !Array.isArray(parsed.items)) {
    throw new Error("Invalid vault format");
  }
  return parsed;
}

export function pruneTombstones(vault: VaultDocument): VaultDocument {
  const cutoff = Date.now() - TOMBSTONE_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return {
    ...vault,
    items: vault.items.filter((item) => {
      const deletedAt = item.deleted_at;
      if (typeof deletedAt !== "string" || deletedAt.length === 0) return true;
      return new Date(deletedAt).getTime() > cutoff;
    }),
  };
}

export function isDeleted(item: VaultItem): boolean {
  return typeof item.deleted_at === "string" && item.deleted_at.length > 0;
}

export function textField(item: VaultItem, key: string): string {
  const value = item[key];
  return typeof value === "string" ? value : "";
}

export function activeLogins(items: VaultItem[], query: string): VaultItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (item.type !== "login" || isDeleted(item)) return false;
    if (q === "") return true;
    const hay = [textField(item, "name"), textField(item, "username"), textField(item, "uri")]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function otherActiveItems(items: VaultItem[]): VaultItem[] {
  return items.filter((item) => item.type !== "login" && !isDeleted(item));
}

export function deletedItems(items: VaultItem[], query: string): VaultItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (!isDeleted(item)) return false;
    if (q === "") return true;
    const hay = [textField(item, "name"), textField(item, "username"), textField(item, "uri")]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function addLogin(
  vault: VaultDocument,
  fields: { name: string; username: string; password: string; uri: string; notes: string }
): VaultDocument {
  const now = new Date().toISOString();
  const login: VaultItem = {
    id: crypto.randomUUID(),
    type: "login",
    name: fields.name,
    username: fields.username,
    password: fields.password,
    uri: fields.uri,
    notes: fields.notes,
    custom_fields: {},
    created_at: now,
    updated_at: now,
  };
  return { ...vault, items: [...vault.items, login] };
}

/** Copies the existing item so folder, custom_fields, and other keys stay. */
export function updateLogin(
  vault: VaultDocument,
  source: VaultItem,
  fields: { name: string; username: string; password: string; uri: string; notes: string }
): VaultDocument {
  const now = new Date().toISOString();
  const updated: VaultItem = {
    ...source,
    type: "login",
    name: fields.name,
    username: fields.username,
    password: fields.password,
    uri: fields.uri,
    notes: fields.notes,
    updated_at: now,
  };
  return {
    ...vault,
    items: vault.items.map((item) => (item.id === source.id ? updated : item)),
  };
}

/** Soft-delete. Trash shows rows with deleted_at. */
export function tombstoneItem(vault: VaultDocument, id: string): VaultDocument {
  const now = new Date().toISOString();
  return {
    ...vault,
    items: vault.items.map((item) =>
      item.id === id ? { ...item, deleted_at: now, updated_at: now } : item
    ),
  };
}

/** Clear deleted_at so the item returns to the vault. */
export function restoreItem(vault: VaultDocument, id: string): VaultDocument {
  const now = new Date().toISOString();
  return {
    ...vault,
    items: vault.items.map((item) =>
      item.id === id ? { ...item, deleted_at: null, updated_at: now } : item
    ),
  };
}
