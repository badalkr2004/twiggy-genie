"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Mic, X } from "lucide-react";

const STORAGE_KEY = "twiggy_genie_banner_dismissed";

export function GenieBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/genie") || pathname.startsWith("/checkout")) {
      setVisible(false);
      return;
    }
    const dismissed = localStorage.getItem(STORAGE_KEY) === "1";
    setVisible(!dismissed);
  }, [pathname]);

  if (!visible) return null;

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  }

  return (
    <div className="animate-rise-in mb-4 relative overflow-hidden rounded-[22px] bg-espresso text-[#faf4ee] px-5 py-4 sm:px-6 sm:py-4 shadow-md border border-white/10">
      {/* Subtle warm glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/35 blur-3xl"
      />

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-6">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 rounded-2xl overflow-hidden shadow-md ring-2 ring-white/20 animate-float">
            <img
              src="/twiggy-gennie-icon.svg"
              alt="Genie"
              className="h-12 w-12 object-cover scale-110"
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                New
              </span>
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight">
                Meet Genie, your ordering buddy
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#e5d8cb] mt-0.5 max-w-2xl leading-snug">
              Type or just speak what you feel like eating. Genie picks dishes that fit your diet, fills your cart, and never places an order until you say yes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/genie"
            className="inline-flex items-center gap-1.5 rounded-full bg-sunny px-4 py-2 text-xs sm:text-sm font-extrabold text-[#1b120b] hover:brightness-95 active:scale-95 transition whitespace-nowrap"
          >
            <Mic className="h-3.5 w-3.5" />
            Try Genie
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss banner"
        className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
