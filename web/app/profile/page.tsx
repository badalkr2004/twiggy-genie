"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { McpConnectCard } from "@/components/mcp-connect-card";
import { useApp } from "@/components/app-provider";
import {
  ALLERGENS,
  CITIES,
  DIETS,
  apiFetch,
  formatAllergen,
  type Address,
  type AuditEvent,
  type Diet,
  type SessionInfo,
} from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const { token, profile, loading, refreshProfile, logout, toast } = useApp();

  const [diet, setDiet] = useState<Diet>("veg");
  const [city, setCity] = useState("Pune");
  const [budget, setBudget] = useState("400");
  const [address, setAddress] = useState("");
  const [allergens, setAllergens] = useState<Set<string>>(new Set());

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [newStreet, setNewStreet] = useState("");
  const [newCity, setNewCity] = useState("Pune");

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    if (!profile) return;
    setDiet(profile.diet);
    setCity(profile.city);
    setBudget(String(profile.budget));
    setAddress(profile.address || "");
    setAllergens(new Set(profile.allergens || []));
  }, [profile]);

  const loadExtras = useCallback(async () => {
    if (!token) return;
    const [a, s, au] = await Promise.all([
      apiFetch<Address[]>("/addresses", { token }).catch(() => []),
      apiFetch<SessionInfo[]>("/auth/sessions", { token }).catch(() => []),
      apiFetch<AuditEvent[]>("/audit", { token }).catch(() => []),
    ]);
    setAddresses(a);
    setSessions(s);
    setAudit(au);
  }, [token]);

  useEffect(() => {
    loadExtras();
  }, [loadExtras]);

  if (loading || !profile) return null;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await apiFetch("/profile", {
        method: "PUT",
        body: {
          diet,
          city,
          budget: Number(budget) || 400,
          address: address.trim(),
          allergens: [...allergens],
        },
        token,
      });
      await refreshProfile();
      toast("Preferences saved", "success");
      loadExtras();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await apiFetch("/addresses", {
        method: "POST",
        body: { label: newLabel.trim(), street: newStreet.trim(), city: newCity },
        token,
      });
      setNewLabel("");
      setNewStreet("");
      toast("Address added", "success");
      loadExtras();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  async function copyToken() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast("Code copied to clipboard", "success");
    } catch {
      toast("Could not copy", "error");
    }
  }

  async function signOutEverywhere() {
    if (!token) return;
    try {
      await apiFetch("/auth/logout-all", { method: "POST", token });
    } catch {
      // ignore
    }
    await logout();
    router.push("/login");
  }

  const toggleAllergen = (a: string) =>
    setAllergens((prev) => {
      const next = new Set(prev);
      if (next.has(a)) next.delete(a);
      else next.add(a);
      return next;
    });

  return (
    <AppShell>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Diet, allergens & budget */}
        <section className="soft-card p-6">
          <h2 className="text-lg font-extrabold mb-4">
            Diet, allergens and budget
          </h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex flex-wrap gap-5 border-b border-border/70">
              {DIETS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDiet(d.value)}
                  className={`pb-2 text-sm font-semibold border-b-2 transition-colors ${
                    diet === d.value
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1.5">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5">
                  Budget (₹)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm tabular-nums outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1.5">
                Default address
              </label>
              <input
                required
                minLength={5}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap gap-4 border-b border-border/70">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`pb-2 text-sm capitalize font-semibold border-b-2 transition-colors ${
                    allergens.has(a)
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {formatAllergen(a)}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-95 transition"
            >
              Save changes
            </button>
          </form>
        </section>

        {/* Saved addresses */}
        <section className="soft-card p-6">
          <h2 className="text-lg font-extrabold mb-4">Saved addresses</h2>
          <div className="space-y-3 mb-5">
            {addresses.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No extra saved addresses yet.
              </p>
            )}
            {addresses.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-3 text-sm py-1.5"
              >
                <span className="truncate">
                  <strong>{a.label}</strong>, {a.street}, {a.city}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {a.isDefault ? (
                    <span className="text-xs font-bold text-[var(--safe)]">
                      Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/addresses/${a.id}/default`, {
                          method: "PUT",
                          token,
                        });
                        await refreshProfile();
                        loadExtras();
                      }}
                      className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-secondary"
                    >
                      Set default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/addresses/${a.id}`, {
                        method: "DELETE",
                        token,
                      });
                      loadExtras();
                    }}
                    className="rounded-full bg-red-50 dark:bg-red-950/40 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-300 hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={addAddress}
            className="space-y-3 pt-4 border-t border-border/70"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Label</label>
                <input
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Home, Office"
                  className="w-full rounded-full border border-border bg-card px-4 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Street</label>
                <input
                  required
                  minLength={5}
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  placeholder="Street, area"
                  className="w-full rounded-full border border-border bg-card px-4 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">City</label>
              <select
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="w-full rounded-full border border-border bg-card px-4 py-2 text-sm outline-none focus:border-primary"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-full border border-border bg-card py-2.5 text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Add address
            </button>
          </form>
        </section>

        {/* Connected apps and devices */}
        <section className="soft-card p-6">
          <h2 className="text-lg font-extrabold mb-4">
            Connected apps and devices
          </h2>
          <div className="flex items-center gap-2 mb-2">
            <input
              readOnly
              value={`tg_${token?.slice(0, 12) ?? ""}••••••••••••`}
              className="flex-1 rounded-full border border-border bg-card px-4 py-2 text-sm font-mono outline-none"
            />
            <button
              type="button"
              onClick={copyToken}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary transition-colors shrink-0"
            >
              Copy code
            </button>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Copy this code or grab a ready-made MCP config below to order from
            your favorite AI assistant.
          </p>

          {token && <McpConnectCard token={token} onNotify={toast} />}

          <div className="space-y-2.5 mb-4 text-sm">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between">
                <span>{s.deviceLabel}</span>
                <strong className="text-xs">
                  {s.current
                    ? "This device"
                    : new Date(s.createdAt).toLocaleDateString()}
                </strong>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={signOutEverywhere}
            className="w-full rounded-full bg-red-50 dark:bg-red-950/40 py-2.5 text-sm font-bold text-red-700 dark:text-red-300 hover:bg-red-100 transition-colors"
          >
            Sign out everywhere
          </button>
        </section>

        {/* Recent activity */}
        <section className="soft-card p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-extrabold mb-4">Recent activity</h2>
            <div className="space-y-3 text-sm">
              {audit.length === 0 && (
                <p className="text-muted-foreground">No recent activity yet.</p>
              )}
              {audit.slice(0, 8).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="truncate font-mono text-xs">
                    {ev.action}
                  </span>
                  <span className="text-xs font-bold shrink-0">
                    {new Date(ev.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-5 mt-5 border-t border-border/70 flex items-center justify-between text-sm">
            <Link href="/ops" className="font-semibold text-primary hover:underline">
              Open team dashboard &rarr;
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/");
              }}
              className="font-semibold text-muted-foreground hover:text-foreground"
            >
              Log out
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
