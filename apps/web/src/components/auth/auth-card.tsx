import type { ReactNode } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import { Card } from "@/components/ui/card";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center bg-background px-4 py-12">
      {/* Background Ambient Glow */}
      <div className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Link href="/" className="flex items-center gap-2 group mb-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-emerald-500 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-105">
              <Zap className="h-5 w-5 fill-white/20 text-white" />
            </span>
            <span className="font-heading text-xl font-bold tracking-tight">
              LaunchFlow
            </span>
          </Link>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle ? (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        <Card className="border border-border/80 bg-card/90 p-6 shadow-lg backdrop-blur-sm">
          {children}
        </Card>

        {footer ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </p>
        ) : null}
      </div>
    </main>
  );
}
