import type { ReactNode } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import LiquidGrid from "@/components/originkit/ui/liquid-grid";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center bg-[#070c07] text-white px-4 py-12 overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-300">
      {/* Background Interactive Liquid Grid Canvas */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-25">
        <LiquidGrid
          mode="dots"
          background="transparent"
          lineColor="rgba(255, 255, 255, 0.18)"
          glowColor="#3fac62"
          cellSize={24}
          radius={70}
          intensity={80}
        />
      </div>

      {/* Background Ambient Glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[450px] w-[450px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <Link href="/" className="flex items-center gap-2.5 group mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 font-bold shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <span className="font-heading text-2xl font-bold tracking-tight text-white">
              LunchFlow
            </span>
          </Link>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {title}
          </h1>
          {subtitle ? (
            <p className="text-xs sm:text-sm text-slate-400 max-w-xs">{subtitle}</p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-b from-[#0d170d]/90 via-[#0a120a]/90 to-[#070c07]/90 p-7 sm:p-8 shadow-2xl backdrop-blur-xl">
          {children}
        </div>

        {footer ? (
          <p className="mt-6 text-center text-xs sm:text-sm text-slate-400">
            {footer}
          </p>
        ) : null}
      </div>
    </main>
  );
}
