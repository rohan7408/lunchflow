import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in | LunchFlow",
};

export default function LoginPage() {
  return (
    <AuthCard
      title="Sign in to your account"
      subtitle="Welcome back to your workspace"
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            Create one free
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
