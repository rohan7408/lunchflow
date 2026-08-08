"use client";

export function getNextParam(): string | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return new URLSearchParams(window.location.search).get("next") ?? undefined;
}
