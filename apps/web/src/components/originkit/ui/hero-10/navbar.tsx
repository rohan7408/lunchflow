// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import Link from "next/link";
import { Zap } from "lucide-react";

const LINK_CLASS =
  "inline-flex min-h-11 items-center font-geist text-[16px] font-normal leading-none text-white/90 touch-manipulation whitespace-nowrap transition-opacity duration-200 ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [-webkit-tap-highlight-color:transparent] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-100";

const Logo = () => (
  <Link
    href="/"
    aria-label="LunchFlow home"
    className="inline-flex min-h-11 items-center gap-2.5 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [-webkit-tap-highlight-color:transparent]"
  >
    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-black font-bold shadow-xs">
      <Zap className="h-4 w-4 fill-current" />
    </div>
    <span className="font-geist text-[24px] font-semibold leading-none text-white whitespace-nowrap">
      LunchFlow
    </span>
  </Link>
);

export const Navbar = () => {
  return (
    <nav aria-label="Primary" className="relative z-30 w-full">
      {/* Mobile / tablet - logo + menu */}
      <div className="flex w-full items-center justify-between p-4 desktop-sm:hidden">
        <Logo />

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-full bg-white/10 px-4 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-9 items-center justify-center rounded-full bg-emerald-500 px-4 text-xs font-semibold text-black transition-opacity hover:opacity-90"
          >
            Get started
          </Link>
        </div>
      </div>

      {/* Desktop - Logo | centered links | auth */}
      <div className="mx-auto hidden w-full max-w-[1512px] items-center px-10 py-5 desktop-sm:flex desktop-sm:px-16">
        <div className="flex flex-1 items-center">
          <Logo />
        </div>

        <div className="mx-auto flex w-full max-w-[618px] items-center justify-center gap-10">
          <ul className="flex items-center gap-10">
            <li>
              <a href="#features" className={LINK_CLASS}>
                Features
              </a>
            </li>
            <li>
              <a href="#pricing" className={LINK_CLASS}>
                Pricing
              </a>
            </li>
            <li>
              <a href="#metrics" className={LINK_CLASS}>
                Metrics
              </a>
            </li>
            <li>
              <Link href="/dashboard" className={LINK_CLASS}>
                Dashboard
              </Link>
            </li>
          </ul>
        </div>

        <div className="flex flex-1 shrink-0 items-center justify-end gap-4">
          <Link
            href="/login"
            className={LINK_CLASS}
          >
            Sign in
          </Link>

          <Link
            href="/register"
            className="inline-flex h-10 min-h-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 px-5 font-geist text-[15px] font-semibold leading-none text-black touch-manipulation whitespace-nowrap transition-opacity duration-200 ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [-webkit-tap-highlight-color:transparent] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90"
          >
            Get started
          </Link>
        </div>
      </div>
    </nav>
  );
};
