"use server";

import { redirect } from "next/navigation";

import {
  authedRequest,
  forgotPasswordRequest,
  getTenantContextRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  resetPasswordRequest,
  switchTenantRequest,
  type ApiUser,
  type TenantContext,
} from "./api-client";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "./schemas";
import { clearSession, getRefreshToken, setSession } from "./session";

export type ActionResult = { error?: string; ok?: boolean };

function firstError(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "Please check the form and try again.";
}

function isSafeNext(next?: string): string | undefined {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) {
    return undefined;
  }
  return next;
}

export async function loginAction(
  input: LoginInput,
  next?: string,
): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  let session: Awaited<ReturnType<typeof loginRequest>>;
  try {
    session = await loginRequest(parsed.data);
  } catch {
    return { error: "Invalid email or password" };
  }

  await setSession(session.accessToken, session.refreshToken);
  redirect(isSafeNext(next) ?? "/dashboard");
}

export async function registerAction(
  input: RegisterInput,
  next?: string,
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  let session: Awaited<ReturnType<typeof registerRequest>>;
  try {
    session = await registerRequest(parsed.data);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not create the account",
    };
  }

  await setSession(session.accessToken, session.refreshToken);
  redirect(isSafeNext(next) ?? "/dashboard");
}

export async function logoutAction(): Promise<void> {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    await logoutRequest(refreshToken).catch(() => undefined);
  }
  await clearSession();
  redirect("/login");
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  await forgotPasswordRequest(parsed.data.email).catch(() => undefined);
  return { ok: true };
}

export async function resetPasswordAction(
  token: string,
  input: ResetPasswordInput,
): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: firstError(parsed.error) };
  }

  try {
    await resetPasswordRequest(token, parsed.data.password);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to reset password",
    };
  }

  redirect("/login?reset=1");
}

export async function getMeAction(): Promise<ApiUser | null> {
  return authedRequest<ApiUser>("/auth/me", { method: "GET" });
}

export async function getTenantContextAction(): Promise<TenantContext | null> {
  return getTenantContextRequest();
}

export async function switchTenantAction(
  organizationId: string,
): Promise<ActionResult> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return { error: "Not signed in" };
  }

  const result = await switchTenantRequest(organizationId, refreshToken);
  if (!result.ok) {
    return { error: result.error };
  }

  await setSession(result.accessToken, result.refreshToken);
  return { ok: true };
}
