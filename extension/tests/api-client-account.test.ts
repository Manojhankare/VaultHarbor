import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/config/api-base-url", () => ({
  getApiBaseUrl: vi.fn().mockResolvedValue("https://vault.example"),
}));

import {
  apiRequest,
  configureAuthHandlers,
  type AuthRequestContext,
} from "../src/api/client";

describe("API retry account fencing", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("does not resend an old-account body with a refreshed new-account token", async () => {
    let context: AuthRequestContext = { ownerUserId: "user-a", generation: 1 };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "ACCESS_TOKEN_EXPIRED", message: "Expired" },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockImplementationOnce(async () => {
        context = { ownerUserId: "user-b", generation: 2 };
        return new Response(
          JSON.stringify({
            access_token: "token-b",
            refresh_token: "refresh-b",
            expires_in: 3600,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });
    vi.stubGlobal("fetch", fetchMock);
    configureAuthHandlers({
      getRefreshToken: vi.fn().mockResolvedValue("refresh-a"),
      onTokensRefreshed: vi.fn(),
      onAuthFailure: vi.fn(),
      getAuthContext: async () => context,
      isAuthContextCurrent: async (captured) =>
        captured.ownerUserId === context.ownerUserId &&
        captured.generation === context.generation,
    });

    await expect(
      apiRequest("/api/v1/vault", {
        method: "PUT",
        accessToken: "expired-a",
        body: { encrypted_vault: "account-a-secret" },
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.some(
        ([url, options]) =>
          String(url).endsWith("/api/v1/vault") &&
          (options as RequestInit).headers &&
          JSON.stringify((options as RequestInit).headers).includes("token-b")
      )
    ).toBe(false);
  });
});
