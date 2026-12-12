import { clearSession, loadSession, saveSession } from "../session";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type ErrorBody = {
  error?: { code?: string; message?: string; details?: unknown };
};

export function apiBaseUrl(): string | null {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  if (import.meta.env.DEV) return "http://localhost:5000";
  return null;
}

let refreshPromise: Promise<string | null> | null = null;

async function parseError(response: Response): Promise<ApiError> {
  let body: ErrorBody | null = null;
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    body = null;
  }
  const code = body?.error?.code ?? "API_ERROR";
  const message = body?.error?.message ?? (response.statusText || "Request failed.");
  return new ApiError(response.status, code, message, body?.error?.details);
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const current = loadSession();
      if (!current?.refreshToken) return null;
      const base = apiBaseUrl();
      if (!base) return null;
      const response = await fetch(`${base}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: current.refreshToken }),
      });
      if (!response.ok) {
        clearSession();
        return null;
      }
      const data = (await response.json()) as {
        access_token: string;
        refresh_token: string;
      };
      const latest = loadSession();
      saveSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        email: latest?.email ?? current.email,
      });
      return data.access_token;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    accessToken?: string | null;
    skipAuth?: boolean;
  } = {}
): Promise<T> {
  const base = apiBaseUrl();
  if (!base) {
    throw new ApiError(0, "API_URL_MISSING", "This build has no API URL.");
  }

  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let accessToken = options.accessToken;
  if (!options.skipAuth && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const send = (token: string | null | undefined) => {
    const nextHeaders = { ...headers };
    if (!options.skipAuth && token) nextHeaders.Authorization = `Bearer ${token}`;
    return fetch(`${base}${path}`, {
      method,
      headers: nextHeaders,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  };

  let response: Response;
  try {
    response = await send(accessToken);
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the API.");
  }

  if (response.status === 401 && !options.skipAuth && accessToken) {
    const err = await parseError(response);
    if (err.code === "ACCESS_TOKEN_EXPIRED") {
      const renewed = await refreshAccessToken();
      if (!renewed) {
        clearSession();
        throw err;
      }
      try {
        response = await send(renewed);
      } catch {
        throw new ApiError(0, "NETWORK_ERROR", "Could not reach the API.");
      }
    } else if (
      err.code === "ACCESS_TOKEN_INVALID" ||
      err.code === "REFRESH_TOKEN_INVALID" ||
      err.code === "REFRESH_TOKEN_REUSED"
    ) {
      clearSession();
      throw err;
    } else {
      throw err;
    }
  }

  if (response.status === 204) return undefined as T;
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as T;
}

export function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.code === "ACCOUNT_LOCKED") {
      return "This account is locked for about 15 minutes after too many sign-in attempts.";
    }
    if (err.code === "REGISTRATION_CONFLICT") {
      return "An account with that email already exists.";
    }
    if (err.code === "VAULT_REVISION_CONFLICT") {
      return "This vault changed somewhere else. Reload it before saving.";
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
