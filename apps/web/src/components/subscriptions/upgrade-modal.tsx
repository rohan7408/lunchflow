"use client";

import { useState } from "react";
import { Sparkles, CheckCircle2, Mail, Send, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { contactDeveloperAction } from "@/lib/subscriptions/actions";

interface UpgradeModalProps {
  currentPlan?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "indigo" | "emerald" | "outline";
}

export function UpgradeModal({
  currentPlan = "FREE",
  triggerLabel = "Contact Developer / Upgrade",
  triggerVariant = "indigo",
}: UpgradeModalProps) {
  const [open, setDialogOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setNotice(null);
    const res = await contactDeveloperAction("PREMIUM", message);
    setPending(false);
    if (res.ok) {
      setNotice("Inquiry sent successfully! A developer will contact you shortly.");
      setMessage("");
    } else {
      setNotice(res.error ?? "Failed to send inquiry. Please try emailing directly.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size="sm" className="font-semibold gap-1.5 text-xs">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="indigo" className="text-[10px] px-2 py-0.5 font-bold">
              PREMIUM TIER
            </Badge>
            <Badge variant="emerald" className="text-[10px] px-2 py-0.5 font-bold">
              UNLIMITED ACCESS
            </Badge>
          </div>
          <DialogTitle className="text-xl font-heading font-extrabold mt-1">
            Upgrade to Premium Package
          </DialogTitle>
          <DialogDescription>
            Unlock unlimited customers, catalog items, order registries, and multi-workspace management
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 mt-2">
          {/* Plan Feature Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {currentPlan} Package (Current)
              </span>
              <ul className="text-xs text-muted-foreground flex flex-col gap-1.5">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" /> Max 1 Workspace
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" /> Max 20 Products
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" /> Max 20 Customers
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" /> Max 20 Orders & Billing
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-2 border-t sm:border-t-0 sm:border-l border-border/60 pt-3 sm:pt-0 sm:pl-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                <Zap className="h-3.5 w-3.5" /> PREMIUM Package
              </span>
              <ul className="text-xs text-foreground font-medium flex flex-col gap-1.5">
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Unlimited Workspaces
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Unlimited Products Catalog
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Unlimited Customers & Orders
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Dedicated Priority Support
                </li>
              </ul>
            </div>
          </div>

          {/* Pricing Info */}
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-card">
            <div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Pricing Plan
              </span>
              <p className="font-heading text-lg font-bold text-foreground">
                Contact Developer
              </p>
            </div>
            <a
              href="mailto:developer@lunchflow.io?subject=LunchFlow%20Premium%20Upgrade%20Inquiry"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-indigo-500" /> developer@lunchflow.io
            </a>
          </div>

          {/* Inquiry Form */}
          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Send Upgrade Inquiry Message
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us about your organization size or custom feature requirements..."
              className="w-full rounded-xl border border-border bg-background p-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <Button type="submit" variant="emerald" disabled={pending} className="w-full font-semibold gap-1.5">
              <Send className="h-4 w-4" />
              {pending ? "Sending Inquiry..." : "Submit Upgrade Request"}
            </Button>
            {notice && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 text-center">
                {notice}
              </p>
            )}
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
