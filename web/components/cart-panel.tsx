"use client";

import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import { useApp } from "./app-provider";
import { formatINR } from "@/lib/api";

export function CartPanel({
  ctaLabel = "Review order",
  ctaHref = "/checkout",
}: {
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const { cart, profile, setCartQty, clearCart } = useApp();
  const freeTarget = 499;
  const remaining = Math.max(0, freeTarget - cart.bill.subtotal);
  const progressPct = Math.min(100, Math.round((cart.bill.subtotal / freeTarget) * 100));

  return (
    <aside className="soft-card p-5 sticky top-6">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h3 className="text-base font-bold truncate">
          {cart.restaurantName || "Your cart"}
        </h3>
        {cart.etaMinutes && (
          <span className="shrink-0 rounded-full bg-[var(--safe-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--safe)] tabular-nums">
            ETA {cart.etaMinutes} min
          </span>
        )}
      </div>

      {!cart.items.length ? (
        <div className="py-10 text-center">
          <p className="text-sm text-muted-foreground mb-4">
            Nothing in your cart yet. Pick a dish or ask Genie to fill it for you.
          </p>
          <Link
            href="/genie"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Ask Genie
          </Link>
        </div>
      ) : (
        <>
          {cart.overBudget && profile && (
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-3">
              Over your {formatINR(profile.budget)} budget by{" "}
              {formatINR(cart.total - profile.budget)}
            </p>
          )}

          <div className="divide-y divide-border/70">
            {cart.items.map((item) => (
              <div key={item.dishId} className="py-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium leading-snug">
                    {item.name}
                  </span>
                  <span className="text-sm font-bold tabular-nums shrink-0">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
                <div className="inline-flex w-fit items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCartQty(item.dishId, item.qty - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary transition-colors"
                    aria-label={`Remove one ${item.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-sm font-bold tabular-nums w-4 text-center">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCartQty(item.dishId, item.qty + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary transition-colors"
                    aria-label={`Add one ${item.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Free delivery progress */}
          <div className="mt-3 mb-4">
            <p className="text-xs text-muted-foreground mb-1.5">
              {remaining === 0
                ? "Free delivery unlocked"
                : `Add ${formatINR(remaining)} for free delivery`}
            </p>
            <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Bill breakdown */}
          <div className="space-y-1.5 text-sm border-t border-border/70 pt-3">
            <div className="flex justify-between text-muted-foreground">
              <span>Item total</span>
              <span className="tabular-nums font-medium text-foreground">
                {formatINR(cart.bill.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery fee</span>
              <span className="tabular-nums font-medium text-foreground">
                {cart.bill.deliveryFee === 0
                  ? "Free"
                  : formatINR(cart.bill.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Platform fee</span>
              <span className="tabular-nums font-medium text-foreground">
                {formatINR(cart.bill.platformFee)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>GST (5%)</span>
              <span className="tabular-nums font-medium text-foreground">
                {formatINR(cart.bill.taxes)}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold pt-2 border-t border-border/70">
              <span>Grand total</span>
              <span className="tabular-nums">
                {formatINR(cart.bill.grandTotal)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Link
              href={ctaHref}
              className="flex w-full items-center justify-center rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-95 transition-opacity"
            >
              {cart.needsExtraConfirmation ? "Review big order" : ctaLabel}
            </Link>
            <button
              type="button"
              onClick={clearCart}
              className="flex w-full items-center justify-center rounded-full border border-border bg-card py-2.5 text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Clear cart
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
