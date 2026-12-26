"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { OpsSkeleton } from "@/components/skeletons";
import { useApp } from "@/components/app-provider";
import { apiFetch, formatINR, type AdminOverview } from "@/lib/api";

export default function OpsPage() {
  const router = useRouter();
  const { token, loading, toast } = useApp();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [evals, setEvals] = useState<{ available: boolean; raw: string | null } | null>(null);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiFetch<AdminOverview>("/admin/overview", { token }),
      apiFetch<{ available: boolean; raw: string | null }>("/admin/evals", { token }),
    ])
      .then(([ov, ev]) => {
        setOverview(ov);
        setEvals(ev);
      })
      .catch((err) => toast((err as Error).message, "error"));
  }, [token, toast]);

  if (loading || !token) return null;
  const k = overview?.kpis;

  const kpiCards = [
    { label: "Users", value: k?.users ?? "—" },
    { label: "Restaurants", value: k?.restaurants ?? "—" },
    { label: "Orders", value: k?.orders ?? "—" },
    { label: "GMV", value: k ? formatINR(k.gmv) : "—" },
    { label: "Paid revenue", value: k ? formatINR(k.paidRevenue) : "—" },
    { label: "Refunded", value: k?.refundedPayments ?? "—" },
    { label: "Unsuitable items stopped", value: k?.guardrailBlocks ?? "—" },
    { label: "Conversations", value: k?.conversations ?? "—" },
  ];

  return (
    <AppShell>
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">
          Business dashboard (team only)
        </h1>
        <span className="rounded-full bg-[var(--pastel-butter)] px-3 py-1 text-xs font-bold text-[#6e4c00] dark:text-amber-200">
          Live data
        </span>
      </div>

      {/* KPI grid */}
      {!overview ? (
        <OpsSkeleton />
      ) : (
        <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        {kpiCards.map((item) => (
          <div key={item.label} className="soft-card p-5">
            <p className="text-xs text-muted-foreground font-medium">
              {item.label}
            </p>
            <p className="text-2xl font-extrabold tabular-nums mt-1.5">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_0.9fr] gap-5 items-start">
        {/* Recent Razorpay payments */}
        <section className="soft-card p-6 overflow-x-auto">
          <h2 className="text-base font-extrabold mb-4">
            Recent Razorpay payments
          </h2>
          {!overview?.recentPayments?.length ? (
            <p className="text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-foreground border-b border-border/70">
                  <th className="pb-2.5 pr-3">Order ID</th>
                  <th className="pb-2.5 pr-3">Amount</th>
                  <th className="pb-2.5 pr-3">Time</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {overview.recentPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-mono text-xs">
                      {p.providerOrderId.slice(0, 16)}
                    </td>
                    <td className="py-3 pr-3 font-semibold tabular-nums">
                      {formatINR(Math.round(p.amount / 100))}
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground tabular-nums text-xs">
                      {new Date(p.createdAt).toLocaleTimeString()}
                    </td>
                    <td className="py-3">
                      <span
                        className={`text-xs font-extrabold ${
                          p.status === "PAID"
                            ? "text-[var(--safe)]"
                            : p.status === "FAILED"
                              ? "text-red-600"
                              : p.status === "CREATED"
                                ? "text-primary"
                                : "text-muted-foreground"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Right column: Activity log + Genie quality check */}
        <div className="space-y-5">
          <section className="soft-card p-6">
            <h2 className="text-base font-extrabold mb-3">Activity log</h2>
            <div className="space-y-2.5 text-sm">
              {!overview?.recentAudit?.length && (
                <p className="text-muted-foreground text-xs">No events yet.</p>
              )}
              {overview?.recentAudit?.slice(0, 8).map((ev) => (
                <p key={ev.id} className="font-mono text-xs text-foreground/85">
                  {ev.action}
                </p>
              ))}
            </div>
          </section>

          <section className="soft-card p-6">
            <h2 className="text-base font-extrabold mb-3">
              Genie quality check
            </h2>
            {evals?.available && evals.raw ? (
              <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap max-h-56 overflow-auto">
                {evals.raw}
              </pre>
            ) : (
              <div className="space-y-2.5 text-sm">
                <p className="text-xs text-muted-foreground">
                  Run <code className="font-mono">bun run eval</code> in the backend to populate live quality results.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
        </>
      )}
    </AppShell>
  );
}
