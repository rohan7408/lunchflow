"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        style: {
          background: "#0c160c",
          color: "#f8fafc",
          border: "1px solid rgba(63, 172, 98, 0.3)",
          borderRadius: "0.75rem",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
          fontSize: "0.875rem",
        },
      }}
    />
  );
}

export { toast } from "sonner";
