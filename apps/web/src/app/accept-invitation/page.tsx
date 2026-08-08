"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { getMeAction } from "@/lib/auth/actions";
import { acceptInvitationAction } from "@/lib/organizations/actions";

export default function AcceptInvitationPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-svh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
        </main>
      }
    >
      <AcceptInvitation />
    </Suspense>
  );
}

function AcceptInvitation() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [signedIn, setSignedIn] = useState<boolean | undefined>(undefined);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void getMeAction().then((user) => {
      if (active) setSignedIn(user !== null);
    });
    return () => {
      active = false;
    };
  }, []);

  async function accept() {
    if (!token) return;
    setPending(true);
    setError(undefined);
    const result = await acceptInvitationAction(token);
    if (result.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-1 text-center">
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            LaunchFlow
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            You&apos;ve been invited
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            An organization wants you to join it on LaunchFlow
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {!token ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              This invitation link is missing its token. Check the link in your email.
            </p>
          ) : signedIn === undefined ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Checking your session...</p>
          ) : signedIn ? (
            <>
              <button
                type="button"
                onClick={() => void accept()}
                disabled={pending}
                className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                {pending ? "Accepting..." : "Accept invitation"}
              </button>
              {error ? (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
                >
                  {error}
                </p>
              ) : (
                <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
                  You&apos;ll be added to the organization as a member.
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href={`/login?next=/accept-invitation?token=${encodeURIComponent(token)}`}
                className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                Sign in to accept
              </Link>
              <Link
                href={`/register?next=/accept-invitation?token=${encodeURIComponent(token)}`}
                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-900 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-50"
              >
                Create an account
              </Link>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                You must be signed in with the same email the invitation was sent to.
              </p>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          <Link
            href="/organizations"
            className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
          >
            Back to organizations
          </Link>
        </p>
      </div>
    </main>
  );
}
