import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetChromeStorage } from "./setup";

const mocks = vi.hoisted(() => ({
  commitImportBatch: vi.fn(),
}));

vi.mock("../src/vault/storage", () => ({
  getEncryptedVault: vi.fn().mockResolvedValue({ revision: 1 }),
  getLatestConflict: vi.fn().mockResolvedValue(null),
  getLatestPendingChange: vi.fn().mockResolvedValue(null),
}));
vi.mock("../src/vault/vault", () => ({
  commitImportBatch: mocks.commitImportBatch,
}));

import {
  appendImportSession,
  clearImportSessionForTests,
  clearImportSessionMemoryForTests,
  commitImportSession,
  startImportSession,
} from "../src/background/import-session";

describe("import session worker restart", () => {
  beforeEach(async () => {
    resetChromeStorage();
    await clearImportSessionForTests();
    vi.clearAllMocks();
    mocks.commitImportBatch.mockResolvedValue({ imported: 1 });
  });

  it("rehydrates buffered import data from session storage", async () => {
    const started = await startImportSession();
    const login = {
      name: "Restart-safe",
      uri: "https://example.com",
      username: "u",
      password: "p",
    };
    await appendImportSession(started.sessionId, [login], []);
    clearImportSessionMemoryForTests();

    await expect(commitImportSession(started.sessionId)).resolves.toEqual({
      imported: 1,
    });
    expect(mocks.commitImportBatch).toHaveBeenCalledWith([login], []);
  });
});
