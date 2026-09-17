import { describe, expect, it, vi } from "vitest";
import { withVaultMutationRollback } from "../../src/vault/mutation-coordinator";

describe("local mutation rollback", () => {
  it("restores the captured cache when durable persistence fails", async () => {
    let cache = { items: ["before"] };
    const restore = vi.fn((snapshot: typeof cache) => {
      cache = snapshot;
    });

    await expect(
      withVaultMutationRollback(
        () => structuredClone(cache),
        restore,
        async () => {
          cache = { items: ["before", "uncommitted"] };
          throw new Error("IndexedDB transaction aborted");
        }
      )
    ).rejects.toThrow("IndexedDB transaction aborted");

    expect(cache).toEqual({ items: ["before"] });
    expect(restore).toHaveBeenCalledOnce();
  });
});
