"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { OrdersSkeleton } from "@/components/skeletons";
import { useApp } from "@/components/app-provider";
import {
  API_BASE,
  apiFetch,
  assetUrl,
  formatINR,
  type Cart,
  type OrderRecord,
} from "@/lib/api";

const STAGE_LABELS: Record<string, string> = {
  PLACED: "Order placed",
  ACCEPTED: "Restaurant accepted",
  PREPARING: "Cooking your food",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
};

const ALL_STAGES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export default function OrdersPage() {
  const router = useRouter();
  const { token, loading, applyCart, toast } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [fetching, setFetching] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const streamsRef = useRef<AbortController[]>([]);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  const stopStreams = useCallback(() => {
    streamsRef.current.forEach((c) => c.abort());
    streamsRef.current = [];
  }, []);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    stopStreams();
    try {
      const list = await apiFetch<OrderRecord[]>("/orders", { token });
      setOrders(list);
      if (list.length && !selectedId) setSelectedId(list[0].orderId);

      // Subscribe live SSE streams for active orders
      for (const o of list) {
        if (o.status === "DELIVERED" || o.status === "CANCELLED") continue;
        const controller = new AbortController();
        streamsRef.current.push(controller);
        (async () => {
          try {
            const res = await fetch(`${API_BASE}/orders/${o.orderId}/stream`, {
              headers: { authorization: `Bearer ${token}` },
              signal: controller.signal,
            });
            if (!res.ok || !res.body) return;
            const reader = res.body
              .pipeThrough(new TextDecoderStream())
              .getReader();
            let buf = "";
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += value;
              const frames = buf.split("\n\n");
              buf = frames.pop() || "";
              for (const f of frames) {
                const line = f.split("\n").find((l) => l.startsWith("data: "));
                if (!line) continue;
                const updated = JSON.parse(line.slice(6)) as OrderRecord;
                setOrders((prev) =>
                  prev.map((x) =>
                    x.orderId === updated.orderId ? updated : x,
                  ),
                );
              }
            }
          } catch {
            // stream closed
          }
        })();
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setFetching(false);
    }
  }, [token, selectedId, stopStreams, toast]);

  useEffect(() => {
    loadOrders();
    return () => stopStreams();
  }, [loadOrders, stopStreams]);

  async function handleReorder(orderId: string) {
    if (!token) return;
    try {
      const res = await apiFetch<{ cart: Cart; skipped: { name: string }[] }>(
        `/orders/${orderId}/reorder`,
        { method: "POST", token },
      );
      applyCart(res.cart);
      toast(
        res.skipped.length
          ? `Added to cart (${res.skipped.length} item skipped for your profile)`
          : "Added items to your cart",
        "success",
      );
      router.push("/checkout");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setFetching(false);
    }
  }

  async function handleCancel(orderId: string) {
    if (!token) return;
    const prevOrders = orders;
    setOrders((list) =>
      list.map((o) =>
        o.orderId === orderId ? { ...o, status: "CANCELLED", cancellable: false } : o,
      ),
    );
    try {
      await apiFetch(`/orders/${orderId}/cancel`, { method: "POST", token });
      toast("Order cancelled");
      loadOrders();
    } catch (err) {
      setOrders(prevOrders);
      toast((err as Error).message, "error");
    } finally {
      setFetching(false);
    }
  }

  if (loading || !token) return null;

  const active =
    orders.find((o) => o.orderId === selectedId) ?? orders[0] ?? null;
  const earlier = orders.filter((o) => o.orderId !== active?.orderId);
  const stageIdx = active
    ? active.status === "CANCELLED"
      ? -1
      : ALL_STAGES.indexOf(active.status)
    : 0;
  const riderPct =
    stageIdx <= 0 ? 15 : stageIdx === 1 ? 30 : stageIdx === 2 ? 52 : stageIdx === 3 ? 78 : 96;

  return (
    <AppShell>
      {fetching ? (
        <OrdersSkeleton />
      ) : !active ? (
        <div className="soft-card p-12 text-center">
          <h1 className="text-2xl font-extrabold mb-2">No orders yet</h1>
          <p className="text-sm text-muted-foreground mb-5">
            Once you place an order, you can watch it move from kitchen to door here.
          </p>
          <Link
            href="/genie"
            className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
          >
            Ask Genie for dinner
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_0.9fr] gap-5 items-start">
          {/* Active Order Detail */}
          <section className="soft-card p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Order #{active.orderId.slice(0, 6).toUpperCase()}
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {new Date(active.createdAt).toLocaleString()}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  active.status === "CANCELLED"
                    ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
                    : active.status === "DELIVERED"
                      ? "bg-[var(--safe-soft)] text-[var(--safe)]"
                      : "bg-accent text-accent-foreground"
                }`}
              >
                {STAGE_LABELS[active.status] || active.status}
              </span>
            </div>

            <div className="space-y-3 mb-5">
              {active.items.map((item) => (
                <div
                  key={item.dishId}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="pastel-sage h-12 w-12 shrink-0 rounded-[14px] p-1.5 flex items-center justify-center">
                      <img
                        src={assetUrl("/images/biryani.jpg")}
                        alt={item.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Quantity {item.qty}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-sm tabular-nums">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-b border-border/70 py-3.5 mb-5 text-sm">
              <span className="text-muted-foreground font-medium">
                Total with fees and tax
              </span>
              <span className="text-base font-extrabold tabular-nums">
                {formatINR(active.bill?.grandTotal ?? active.total)}
              </span>
            </div>

            {/* 5-step vertical timeline */}
            {active.status !== "CANCELLED" ? (
              <div className="space-y-4 mb-6">
                {ALL_STAGES.map((stage, idx) => {
                  const done = idx <= stageIdx;
                  const current = idx === stageIdx;
                  return (
                    <div key={stage} className="flex items-start gap-3">
                      <span
                        className={`mt-1 h-3 w-3 rounded-full shrink-0 ${
                          done ? "bg-emerald-500" : "bg-border"
                        } ${current ? "ring-4 ring-emerald-500/20" : ""}`}
                      />
                      <div>
                        <p
                          className={`text-sm font-bold ${
                            done ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {STAGE_LABELS[stage]}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {current
                            ? "Now"
                            : done
                              ? "Completed"
                              : "Coming up"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-red-600 font-semibold mb-6">
                This order was cancelled. Any paid amount has been marked for refund.
              </p>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => handleReorder(active.orderId)}
                className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Order again
              </button>
              {active.cancellable && (
                <button
                  type="button"
                  onClick={() => handleCancel(active.orderId)}
                  className="rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300 transition-colors"
                >
                  Cancel order
                </button>
              )}
            </div>
          </section>

          {/* Right column: Route Map + Earlier orders */}
          <aside className="soft-card p-5 space-y-5">
            {/* Stylized clean route map matching screens/web/Orders and tracking.png */}
            <div className="relative h-56 rounded-[18px] bg-[#ede8e2] dark:bg-[#2a211b] overflow-hidden p-4">
              <div className="grid grid-cols-4 gap-3 h-full opacity-90">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-white/85 dark:bg-white/10"
                  />
                ))}
              </div>
              <svg
                viewBox="0 0 300 180"
                className="absolute inset-0 h-full w-full pointer-events-none"
              >
                <path
                  d="M 45 155 L 45 95 L 180 95 L 180 35 L 260 35"
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="260" cy="35" r="7" fill="#16a34a" />
                <circle
                  cx={45 + (riderPct / 100) * 215}
                  cy={riderPct < 35 ? 110 : riderPct < 65 ? 95 : 42}
                  r="8"
                  fill="#1b120b"
                  stroke="#fff"
                  strokeWidth="2.5"
                />
              </svg>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Arriving in</span>
                <strong className="text-lg font-extrabold tabular-nums">
                  {active.status === "DELIVERED"
                    ? "Delivered"
                    : active.status === "CANCELLED"
                      ? "Cancelled"
                      : "28 min"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Your rider</span>
                <strong>Ravi</strong>
              </div>
            </div>

            <a
              href="tel:+919000000000"
              className="flex w-full items-center justify-center rounded-full bg-foreground py-3 text-sm font-bold text-background hover:opacity-90 transition-opacity"
            >
              Call rider
            </a>

            <div className="pt-2 border-t border-border/70">
              <h2 className="text-sm font-bold mb-2.5">Earlier orders</h2>
              {earlier.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Your past orders will appear here.
                </p>
              ) : (
                <div className="space-y-2">
                  {earlier.map((o) => (
                    <button
                      key={o.orderId}
                      type="button"
                      onClick={() => setSelectedId(o.orderId)}
                      className="w-full flex items-center justify-between text-sm py-1.5 hover:text-primary transition-colors text-left"
                    >
                      <span className="truncate pr-2">
                        #{o.orderId.slice(0, 6).toUpperCase()},{" "}
                        {new Date(o.createdAt).toLocaleDateString()}
                      </span>
                      <span className="font-bold tabular-nums shrink-0">
                        {formatINR(o.total)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
