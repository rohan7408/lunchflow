import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Layers,
  ShieldCheck,
  Zap,
  UtensilsCrossed,
  Receipt,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground font-sans selection:bg-indigo-500/20 selection:text-indigo-600">
      {/* Top Header Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-emerald-500 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-105">
              <Zap className="h-5 w-5 fill-white/20 text-white" />
            </span>
            <span className="font-heading text-xl font-bold tracking-tight">
              LaunchFlow
            </span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="font-semibold text-sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="indigo" size="sm" className="font-semibold">
                Get started <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 pt-20 pb-16 md:pt-28 md:pb-24">
        {/* Background Ambient Glows */}
        <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[450px] w-[700px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/15 via-emerald-500/10 to-transparent blur-3xl" />

        <div className="mx-auto max-w-4xl text-center">
          {/* Badge Pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-4 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
            <span>Next-Gen Enterprise Allowance & Business Management</span>
            <Badge variant="emerald" className="ml-1 text-[10px] py-0 px-1.5">v2.0</Badge>
          </div>

          {/* Main Title */}
          <h1 className="mt-8 font-heading text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
            Streamline your business & <br />
            <span className="bg-gradient-to-r from-indigo-600 via-indigo-500 to-emerald-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-indigo-300 dark:to-emerald-400">
              lunch allowance workflow
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground leading-relaxed sm:text-xl">
            LaunchFlow is the all-in-one multi-tenant SaaS platform to manage orders, invoices, payments, and team lunch slips seamlessly in real time.
          </p>

          {/* CTA Action Buttons */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link href="/register">
              <Button size="lg" variant="indigo" className="px-8 shadow-lg shadow-indigo-500/25">
                Start Free Trial <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="px-7">
                Sign in to Workspace
              </Button>
            </Link>
          </div>

          {/* Trust Highlights */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Multi-tenant Isolated Security
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Automated Lunch Slip Generation
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Real-time Invoicing & Payments
            </div>
          </div>
        </div>
      </section>

      {/* Interactive App Preview Showcase */}
      <section className="px-6 py-8">
        <div className="mx-auto max-w-5xl rounded-3xl border border-border bg-gradient-to-b from-card via-card to-secondary/30 p-4 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between border-b border-border pb-4 mb-6">
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-rose-500 inline-block" />
              <span className="size-3 rounded-full bg-amber-500 inline-block" />
              <span className="size-3 rounded-full bg-emerald-500 inline-block" />
              <span className="ml-2 text-xs font-semibold text-muted-foreground">app.launchflow.internal/dashboard</span>
            </div>
            <Badge variant="emerald" className="text-xs">Live Environment</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border-indigo-500/20 bg-indigo-50/40 dark:bg-indigo-950/20">
              <CardContent className="p-5">
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">Monthly Revenue</p>
                <p className="mt-2 text-2xl font-bold font-heading">$48,290.00</p>
                <p className="mt-1 text-xs text-emerald-600 font-medium">+18.4% from last month</p>
              </CardContent>
            </Card>

            <Card className="border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/20">
              <CardContent className="p-5">
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">Active Lunch Slips</p>
                <p className="mt-2 text-2xl font-bold font-heading">1,420 Slips</p>
                <p className="mt-1 text-xs text-emerald-600 font-medium">Verified & Processed</p>
              </CardContent>
            </Card>

            <Card className="border-sky-500/20 bg-sky-50/40 dark:bg-sky-950/20">
              <CardContent className="p-5">
                <p className="text-xs font-semibold text-sky-600 dark:text-sky-400 uppercase tracking-wide">Open Invoices</p>
                <p className="mt-2 text-2xl font-bold font-heading">14 Pending</p>
                <p className="mt-1 text-xs text-muted-foreground font-medium">$3,840 outstanding</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section className="px-6 py-20 bg-secondary/30 border-y border-border">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Everything you need to manage operations
            </h2>
            <p className="mt-3 text-muted-foreground text-base max-w-2xl mx-auto">
              Designed with precision UI components for seamless workflow execution and complete organizational visibility.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 mb-5">
                  <UtensilsCrossed className="h-6 w-6" />
                </div>
                <h3 className="font-heading text-lg font-bold">Lunch & Slip Flow</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Automate daily lunch allowances, print formatted thermal slips, and track employee meal usage seamlessly.
                </p>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 mb-5">
                  <Receipt className="h-6 w-6" />
                </div>
                <h3 className="font-heading text-lg font-bold">Invoices & Billing</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Generate professional customer invoices, track partial payments, and handle tax breakdowns easily.
                </p>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400 mb-5">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <h3 className="font-heading text-lg font-bold">Analytics & Insights</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  Get visual revenue charts, top product sales data, and real-time operational status dashboards.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-border py-8 px-6 text-center text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} LaunchFlow Inc. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:underline">Sign In</Link>
            <Link href="/register" className="hover:underline">Register Workspace</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
