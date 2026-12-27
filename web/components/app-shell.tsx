"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageSquare,
  ReceiptText,
  ShoppingCart,
  Moon,
  Sun,
} from "lucide-react";
import { useApp } from "./app-provider";
import { GenieBanner } from "./genie-banner";
import { formatAllergen } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/genie", label: "Ask Genie", icon: MessageSquare },
  { href: "/orders", label: "Orders", icon: ReceiptText },
];

export function AppShell({
  children,
  showPreferenceBar = true,
  orangeFrame = false,
}: {
  children: React.ReactNode;
  showPreferenceBar?: boolean;
  orangeFrame?: boolean;
}) {
  const pathname = usePathname();
  const { profile, cart, dark, toggleDark } = useApp();
  const itemCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
  const initial = (profile?.email?.[0] || profile?.city?.[0] || "P").toUpperCase();

  const dietLabel =
    profile?.diet === "veg"
      ? "vegetarian"
      : profile?.diet === "jain"
        ? "Jain"
        : profile?.diet === "eggetarian"
          ? "eggetarian"
          : "all diets";
  const allergenText = profile?.allergens?.length
    ? `, no ${profile.allergens.map(formatAllergen).join(", no ")}`
    : "";

  const inner = (
    <div
      className={
        orangeFrame
          ? "min-h-[calc(100vh-24px)] rounded-[28px] bg-background px-3.5 sm:px-7 py-4 sm:py-5 pb-24 md:pb-8 overflow-x-hidden"
          : "min-h-screen bg-background pb-24 md:pb-10 overflow-x-hidden"
      }
    >
      <div className="mx-auto max-w-[1280px] px-1 sm:px-3">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 py-2.5 sm:py-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl overflow-hidden shadow-sm transition-transform hover:scale-105 shrink-0"
              aria-label="Twiggy Genie Home"
            >
              <img
                src="/twiggy-gennie-icon.svg"
                alt="Twiggy Genie"
                className="h-10 w-10 object-cover scale-110"
              />
            </Link>

            <nav className="hidden md:flex items-center gap-1.5" aria-label="Primary">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active =
                  href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                      active
                        ? "bg-foreground text-background shadow-sm"
                        : "bg-card text-foreground/80 border border-border hover:bg-secondary"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-card border border-border text-foreground/80 hover:bg-secondary transition-colors"
              aria-label="Toggle dark mode"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/checkout"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-card border border-border text-foreground hover:bg-secondary transition-colors"
              aria-label="View cart"
            >
              <ShoppingCart className="h-4 w-4" />
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground tabular-nums">
                  {itemCount}
                </span>
              )}
            </Link>

            <Link
              href="/profile"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background hover:opacity-90 transition-opacity"
              aria-label="Profile and preferences"
            >
              {initial}
            </Link>
          </div>
        </header>

        {/* Friendly preference bar (no technical jargon!) */}
        {showPreferenceBar && profile && (
          <div className="mb-4 mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              Delivering to{" "}
              <strong className="text-foreground">
                {profile.address ? `${profile.address}, ` : ""}
                {profile.city}
              </strong>
              . Menus are set to {dietLabel}
              {allergenText}.
            </span>
            <Link
              href="/profile"
              className="font-bold text-foreground border-b-2 border-primary pb-0.5 hover:text-primary transition-colors"
            >
              Edit
            </Link>
          </div>
        )}

        <GenieBanner />

        <main>{children}</main>
      </div>

      {/* Floating Ask Genie trigger button (hidden on /genie) */}
      {!pathname.startsWith("/genie") && (
        <Link
          href="/genie"
          aria-label="Ask Genie"
          className="group fixed right-4 bottom-20 md:right-6 md:bottom-6 z-40 inline-flex items-center gap-2 rounded-full bg-primary p-2 md:pl-2 md:pr-4 text-primary-foreground shadow-xl ring-4 ring-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-2xl active:scale-95"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white overflow-hidden shadow-sm">
            <img
              src="/twiggy-gennie-icon.svg"
              alt="Genie"
              className="h-10 w-10 object-cover scale-110 transition-transform duration-300 group-hover:scale-125"
            />
          </span>
          <span className="hidden md:inline text-sm font-extrabold whitespace-nowrap">
            Ask Genie
          </span>
        </Link>
      )}

      {/* Mobile bottom navigation (matching screens/mobile/) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-3 left-3 right-3 z-40 flex md:hidden items-center justify-around gap-1 rounded-full border border-border bg-card/95 backdrop-blur-md px-1.5 py-1.5 shadow-xl"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
        <Link
          href="/checkout"
          aria-label="View cart"
          className="relative flex items-center gap-1 rounded-full px-2.5 py-2 text-xs font-semibold text-muted-foreground shrink-0"
        >
          <ShoppingCart className="h-4 w-4" />
          {itemCount > 0 && (
            <span className="ml-0.5 rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground tabular-nums">
              {itemCount}
            </span>
          )}
        </Link>
      </nav>
    </div>
  );

  if (orangeFrame) {
    return (
      <div className="min-h-screen bg-primary p-2 sm:p-3">{inner}</div>
    );
  }
  return inner;
}
