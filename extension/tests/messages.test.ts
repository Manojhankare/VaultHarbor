import { describe, expect, it } from "vitest";
import { isExtensionPageEvent } from "../src/shared/messages";

describe("extension page events", () => {
  it("accepts typed sync and vault refresh events", () => {
    expect(
      isExtensionPageEvent({
        type: "VAULT_SYNC_EVENT",
        target: "extension-pages",
        reason: "remote_applied",
      })
    ).toBe(true);
    expect(
      isExtensionPageEvent({
        type: "VAULT_DATA_CHANGED",
        target: "extension-pages",
        reason: "import_completed",
      })
    ).toBe(true);
  });

  it("ignores background requests and unrelated runtime messages", () => {
    expect(isExtensionPageEvent({ type: "GET_SYNC_STATUS" })).toBe(false);
    expect(
      isExtensionPageEvent({
        type: "VAULT_DATA_CHANGED",
        target: "content-script",
        reason: "conflict_resolved",
      })
    ).toBe(false);
    expect(isExtensionPageEvent(null)).toBe(false);
    expect(
      isExtensionPageEvent({
        type: "VAULT_SYNC_EVENT",
        target: "extension-pages",
        reason: "unknown",
      })
    ).toBe(false);
  });
});
