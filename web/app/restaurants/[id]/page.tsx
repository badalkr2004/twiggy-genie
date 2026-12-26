"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CartPanel } from "@/components/cart-panel";
import { MenuSkeleton } from "@/components/skeletons";
import { VegMark } from "@/components/veg-mark";
import { useApp } from "@/components/app-provider";
import {
  apiFetch,
  assetUrl,
  formatINR,
  type Dish,
  type RestaurantSummary,
} from "@/lib/api";

interface DetailResponse {
  restaurant: RestaurantSummary;
  dishes: Dish[];
}

export default function RestaurantMenuPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, loading, cart, setCartQty, toast } = useApp();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [showHidden, setShowHidden] = useState(true);
  const [tab, setTab] = useState("Recommended");

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    if (!token || !id) return;
    apiFetch<DetailResponse>(`/restaurants/${id}?include_blocked=true`, { token })
      .then(setData)
      .catch((err) => toast((err as Error).message, "error"));
  }, [token, id, toast]);

  if (loading || !token) return null;

  const r = data?.restaurant;
  const allDishes = data?.dishes ?? [];
  const safeDishes = allDishes.filter((d) => d.safe !== false);
  const hiddenDishes = allDishes.filter((d) => d.safe === false);

  const tabs = ["Recommended", "Popular", "Mild", "Spicy"];
  const visibleSafe = safeDishes.filter((d) => {
    if (tab === "Popular") return d.rating >= 4.2;
    if (tab === "Mild") return d.spiceLevel <= 2;
    if (tab === "Spicy") return d.spiceLevel >= 4;
    return true;
  });

  const qtyOf = (dishId: string) =>
    cart.items.find((i) => i.dishId === dishId)?.qty ?? 0;

  return (
    <AppShell>
      {!r ? (
        <MenuSkeleton />
      ) : (
        <>
          {/* Hero banner card */}
          <section className="soft-card p-5 sm:p-6 mb-5 grid grid-cols-1 md:grid-cols-[0.95fr_1.3fr] gap-6 items-center">
            <div className="pastel-sage rounded-[20px] p-6 flex items-center justify-center">
              <img
                src={assetUrl(r.imageUrl)}
                alt={r.name}
                className="h-44 w-44 rounded-full object-cover shadow-lg ring-8 ring-white"
              />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {r.name}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {r.cuisine} in {r.city}
              </p>
              <div className="mt-5 flex flex-wrap gap-8 text-sm">
                <div>
                  <p className="text-lg font-extrabold tabular-nums">{r.rating}</p>
                  <p className="text-xs text-muted-foreground">Rating</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold tabular-nums">
                    {r.etaMinutes} min
                  </p>
                  <p className="text-xs text-muted-foreground">Delivery</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold">{r.openHours}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.isOpen ? "Open now" : "Closed"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Filter tabs */}
          <div className="flex items-center gap-6 border-b border-border mb-5 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`pb-3 text-sm font-bold border-b-2 whitespace-nowrap transition-colors ${
                  tab === t
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Menu + Sticky Cart */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(310px,0.8fr)] gap-5 items-start">
            <div className="space-y-3">
              {visibleSafe.map((d) => {
                const qty = qtyOf(d.id);
                return (
                  <div
                    key={d.id}
                    className="soft-card p-4 sm:p-5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <VegMark type={d.vegType} />
                        <h3 className="font-bold text-base truncate">{d.name}</h3>
                      </div>
                      <p className="font-bold text-sm tabular-nums">
                        {formatINR(d.price)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {d.spiceLevel >= 4
                          ? "Spicy"
                          : d.spiceLevel >= 2
                            ? "Medium spice"
                            : "Mild"}
                        {d.jainFriendly ? " · Jain friendly" : ""} &middot;{" "}
                        {d.etaMinutes ?? r.etaMinutes} min
                      </p>
                    </div>

                    <div className="flex flex-col items-center gap-2 shrink-0">
                      <div className="pastel-butter rounded-[16px] p-2">
                        <img
                          src={assetUrl(d.imageUrl)}
                          alt={d.name}
                          className="h-16 w-16 rounded-full object-cover shadow-sm ring-2 ring-white"
                        />
                      </div>
                      {r.isOpen ? (
                        qty > 0 ? (
                          <div className="inline-flex items-center gap-2 rounded-full bg-primary px-2 py-1 text-primary-foreground">
                            <button
                              type="button"
                              onClick={() => setCartQty(d.id, qty - 1)}
                              className="p-0.5 hover:opacity-80"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-xs font-bold tabular-nums w-4 text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setCartQty(d.id, qty + 1)}
                              className="p-0.5 hover:opacity-80"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              if (await setCartQty(d.id, 1, { name: d.name, price: d.price, vegType: d.vegType })) {
                                toast(`Added ${d.name}`, "success");
                              }
                            }}
                            className="rounded-full bg-primary px-5 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 transition"
                          >
                            Add
                          </button>
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground font-semibold">
                          Closed
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Collapsible Hidden for you section */}
              {hiddenDishes.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowHidden((prev) => !prev)}
                    className="w-full rounded-full border border-border bg-card py-2.5 text-sm font-bold hover:bg-secondary transition-colors"
                  >
                    {showHidden
                      ? "Hide these again"
                      : `Show ${hiddenDishes.length} dish${hiddenDishes.length > 1 ? "es" : ""} hidden for you`}
                  </button>

                  {showHidden && (
                    <div className="soft-card p-4 sm:p-5">
                      <h3 className="text-sm font-bold mb-3">Hidden for you</h3>
                      <div className="divide-y divide-border/70">
                        {hiddenDishes.map((d) => (
                          <div
                            key={d.id}
                            className="py-2.5 flex items-center justify-between gap-4 text-sm"
                          >
                            <span className="text-muted-foreground">
                              {d.name}
                            </span>
                            <span className="text-xs font-semibold text-red-600 dark:text-red-400 text-right">
                              {d.safetyReasons?.join(" · ") || "Not for your profile"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <CartPanel ctaLabel="Checkout" ctaHref="/checkout" />
          </div>
        </>
      )}
    </AppShell>
  );
}
