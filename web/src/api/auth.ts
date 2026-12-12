import { apiRequest } from "./client";
import { clearSession, loadSession, saveSession } from "../session";
import type { AuthTokensResponse, UserResponse } from "../types";

export async function registerAccount(email: string, password: string): Promise<void> {
  await apiRequest<{ user: UserResponse }>("/api/v1/auth/register", {
    method: "POST",
    body: { email, password },
    skipAuth: true,
  });
}

export async function loginAccount(email: string, password: string): Promise<void> {
  const tokens = await apiRequest<AuthTokensResponse>("/api/v1/auth/login", {
    method: "POST",
    body: { email, password },
    skipAuth: true,
  });
  saveSession({
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    email: email.trim(),
  });
}

export async function fetchMe(): Promise<UserResponse> {
  const session = loadSession();
  if (!session) throw new Error("Sign in required.");
  const data = await apiRequest<{ user: UserResponse }>("/api/v1/auth/me", {
    accessToken: session.accessToken,
  });
  const latest = loadSession();
  if (latest) {
    saveSession({ ...latest, email: data.user.email });
  }
  return data.user;
}

/**
 * Revokes only this tab's refresh token.
 * An empty logout body revokes every session, including the extension.
 * Refresh first so the logout body carries the current token, not a rotated one.
 */
export async function logoutThisTab(): Promise<void> {
  const session = loadSession();
  if (!session?.refreshToken) {
    clearSession();
    return;
  }
  try {
    await fetchMe();
    const latest = loadSession();
    if (!latest?.refreshToken) return;
    await apiRequest<void>("/api/v1/auth/logout", {
      method: "POST",
      accessToken: latest.accessToken,
      body: { refresh_token: latest.refreshToken, all_devices: false },
    });
  } catch {
    // Local sign-out still happens. A failed call must not be retried without the token.
  } finally {
    clearSession();
  }
}
