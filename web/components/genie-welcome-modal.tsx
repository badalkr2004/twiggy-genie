"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Mic, ShieldCheck, Sparkles, X } from "lucide-react";

const WELCOME_KEY = "twiggy_genie_welcome_seen";

export function GenieWelcomeModal() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/genie") || pathname.startsWith("/login")) return;
    const seen = localStorage.getItem(WELCOME_KEY) === "1";
    if (!seen) {
      const t = setTimeout(() => setOpen(true), 450);
      return () => clearTimeout(t);
    }
  }, [pathname]);

  if (!open) return null;

  function dismiss() {
    localStorage.setItem(WELCOME_KEY, "1");
    setOpen(false);
  }

  function tryGenie() {
    localStorage.setItem(WELCOME_KEY, "1");
    setOpen(false);
    router.push("/genie");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="genie-welcome-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b120b]/60 backdrop-blur-sm p-4"
      onClick={dismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-rise-in relative w-full max-w-[460px] overflow-hidden rounded-[28px] bg-card border border-border shadow-2xl"
      >
        {/* Top brand hero */}
        <div className="relative bg-espresso text-[#faf4ee] px-7 pt-8 pb-7 text-center overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-44 w-64 rounded-full bg-primary/40 blur-3xl"
          />
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close welcome banner"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative mx-auto mb-4 h-16 w-16 rounded-2xl overflow-hidden shadow-xl ring-2 ring-white/25 animate-float">
            <img
              src="/twiggy-gennie-icon.svg"
              alt="Twiggy Genie"
              className="h-16 w-16 object-cover scale-110"
            />
          </div>

          <span className="relative inline-flex items-center gap-1 rounded-full bg-primary px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white mb-2.5">
            New feature
          </span>
          <h2
            id="genie-welcome-title"
            className="relative text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight"
          >
            Meet Genie, your ordering buddy
          </h2>
          <p className="relative mt-2 text-sm text-[#e5d8cb] leading-relaxed">
            Ordering dinner just got easier. Tell Genie what you feel like eating instead of scrolling forever.
          </p>
        </div>

        {/* Highlights */}
        <div className="p-6 space-y-3.5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Mic className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Type or just speak</p>
              <p className="text-xs text-muted-foreground">
                Say &ldquo;spicy dinner under ₹400&rdquo; and Genie builds your cart.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--safe-soft)] text-[var(--safe)]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Always fits how you eat</p>
              <p className="text-xs text-muted-foreground">
                Veg, Jain, or allergy rules are checked before anything reaches your cart.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--pastel-butter)] text-[#7a5200] dark:text-amber-200">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Nothing ordered without your yes</p>
              <p className="text-xs text-muted-foreground">
                You review the exact bill and confirm before we send it to the kitchen.
              </p>
            </div>
          </div>

          <div className="pt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={tryGenie}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground hover:opacity-95 active:scale-[0.98] transition"
            >
              Try Genie now
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="w-full rounded-full py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
