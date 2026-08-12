import "server-only";

import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setSession,
} from "./session";

export interface ApiUser {
  id: string;
  email: string;
  name: string;
  isEmailVerified: boolean;
  isPlatformAdmin?: boolean;
}

interface LoginResponse {
  user: ApiUser;
  accessToken: string;
  refreshToken: string;
}

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

function apiUrl(): string {
  return process.env.API_URL ?? "http://localhost:3001";
}

function endpoint(path: string): string {
  return `${apiUrl()}/api/v1${path}`;
}

async function call(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(endpoint(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
}

export async function loginRequest(input: {
  email: string;
  password: string;
}): Promise<LoginResponse> {
  const res = await call("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new ApiError("Invalid email or password", res.status);
  }
  return (await res.json()) as LoginResponse;
}

export async function registerRequest(input: {
  email: string;
  name: string;
  password: string;
}): Promise<LoginResponse> {
  const res = await call("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message =
      (body as { message?: string } | null)?.message ??
      (res.status === 409
        ? "An account with this email already exists"
        : "Could not create the account");
    throw new ApiError(message, res.status);
  }
  return (await res.json()) as LoginResponse;
}

export async function logoutRequest(refreshToken: string): Promise<void> {
  await call("/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function getTenantContextRequest(): Promise<TenantContext | null> {
  const result = await authedRequestDetailed<TenantContext>("/tenant/context", {
    method: "GET",
  });
  return result.ok ? result.data : null;
}

export interface TenantContext {
  organization: { id: string; name: string; slug: string };
  role: string;
}

export async function switchTenantRequest(
  organizationId: string,
  refreshToken: string,
): Promise<
  | { ok: true; accessToken: string; refreshToken: string }
  | { ok: false; error: string; status: number }
> {
  const result = await authedRequestDetailed<{
    accessToken: string;
    refreshToken: string;
  }>("/auth/switch-tenant", {
    method: "POST",
    body: JSON.stringify({ organizationId, refreshToken }),
  });
  if (!result.ok) {
    return result;
  }
  return { ok: true, ...result.data };
}

export async function forgotPasswordRequest(email: string): Promise<void> {
  await call("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordRequest(
  token: string,
  newPassword: string,
): Promise<void> {
  const res = await call("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });
  if (!res.ok) {
    throw new ApiError("This reset link is invalid or has expired", res.status);
  }
}

export async function verifyEmailRequest(token: string): Promise<void> {
  const res = await call("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    throw new ApiError("This verification link is invalid or has expired", res.status);
  }
}

/**
 * Calls an authenticated endpoint. On 401 it tries to rotate the refresh
 * token once, updates the httpOnly cookies, and retries the request.
 * Returns null when the session can no longer be refreshed.
 */
export async function authedRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T | null> {
  const result = await authedRequestDetailed<T>(path, init);
  return result.ok ? result.data : null;
}

/**
 * Like authedRequest but surfaces the error message and status from the API
 * response body (single or array of validation messages).
 */
export async function authedRequestDetailed<T>(
  path: string,
  init: RequestInit = {},
): Promise<
  | { ok: true; data: T }
  | { ok: false; error: string; status: number }
> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { ok: false, error: "Not signed in", status: 401 };
  }

  let response = await call(path, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    const refreshed = await tryRefresh();
    if (!refreshed) {
      await clearSession();
      return { ok: false, error: "Your session has expired", status: 401 };
    }
    response = await call(path, {
      ...init,
      headers: {
        ...init.headers,
        Authorization: `Bearer ${refreshed.accessToken}`,
      },
    });
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message =
      (body as { message?: string | string[] } | null)?.message ?? "Request failed";
    const text = Array.isArray(message) ? message[0] : message;
    return { ok: false, error: text, status: response.status };
  }
  if (response.status === 204) {
    return { ok: true, data: undefined as T };
  }
  return { ok: true, data: (await response.json()) as T };
}

async function tryRefresh(): Promise<RefreshResponse | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  const res = await call("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as RefreshResponse;
  await setSession(data.accessToken, data.refreshToken);
  return data;
}

export async function refreshSessionForSetup(): Promise<boolean> {
  return (await tryRefresh()) !== null;
}

export async function updateAccessToken(accessToken: string): Promise<void> {
  await setAccessToken(accessToken);
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
