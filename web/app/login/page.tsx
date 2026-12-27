"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/app-provider";
import {
  ALLERGENS,
  CITIES,
  DIETS,
  apiFetch,
  assetUrl,
  formatAllergen,
  type Diet,
} from "@/lib/api";

function LoginFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { setSession, toast, token } = useApp();

  const [mode, setMode] = useState<"signup" | "login">(
    params.get("mode") === "login" ? "login" : "signup",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [city, setCity] = useState<string>("Pune");
  const [budget, setBudget] = useState("400");
  const [address, setAddress] = useState("");
  const [allergens, setAllergens] = useState<Set<string>>(new Set(["peanut"]));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (token) router.replace("/");
  }, [token, router]);

  function toggleAllergen(a: string) {
    setAllergens((prev) => {
      const next = new Set(prev);
      if (next.has(a)) next.delete(a);
      else next.add(a);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body =
        mode === "signup"
          ? {
              email: email.trim(),
              password,
              diet,
              city,
              budget: Number(budget) || 400,
              address: address.trim(),
              allergens: [...allergens],
            }
          : { email: email.trim(), password };
      const { token: tok } = await apiFetch<{ token: string }>(
        `/auth/${mode}`,
        { method: "POST", body },
      );
      await setSession(tok);
      toast(mode === "signup" ? "Account created!" : "Welcome back!", "success");
      router.push("/");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo() {
    setBusy(true);
    try {
      const { token: tok } = await apiFetch<{ token: string }>("/eval/token", {
        method: "POST",
        body: { diet: "veg", allergens: ["peanut"], city: "Pune", budget: 500 },
      });
      await setSession(tok);
      toast("Signed into demo account", "success");
      router.push("/");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background">
      {/* Left espresso brand panel */}
      <div className="hidden lg:flex flex-col justify-between bg-espresso text-[#faf4ee] p-12">
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <img
              src="/twiggy-genie-dark.svg"
              alt="Twiggy Genie"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <h1 className="mt-8 text-5xl font-extrabold leading-[1.08] tracking-tight">
            Good food that fits how you eat
          </h1>
          <ul className="mt-8 space-y-3.5 text-base font-semibold text-[#f3e6da]">
            <li>Food filtered for your diet</li>
            <li>Nothing ordered without your yes</li>
            <li>Order by typing or talking</li>
            <li>Live order tracking</li>
          </ul>
        </div>

        <div className="rounded-[24px] bg-[#fde2d8] p-8 flex items-center justify-center mt-8">
          <img
            src={assetUrl("/images/north-indian.jpg")}
            alt="North Indian food"
            className="h-56 w-56 rounded-full object-cover shadow-xl ring-8 ring-white"
          />
        </div>
      </div>

      {/* Right clean form card */}
      <div className="flex flex-col items-center justify-center p-4 sm:p-10">
        {/* Compact mobile brand header */}
        <div className="mb-5 flex lg:hidden flex-col items-center text-center">
          <img
            src="/twiggy-genie-light.svg"
            alt="Twiggy Genie"
            className="h-8 w-auto object-contain dark:hidden"
          />
          <img
            src="/twiggy-genie-dark.svg"
            alt="Twiggy Genie"
            className="hidden h-8 w-auto object-contain dark:block"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Good food that fits how you eat
          </p>
        </div>

        <div className="w-full max-w-[460px] soft-card p-5 sm:p-8">
          {/* Underline tabs */}
          <div className="flex items-center gap-6 border-b border-border mb-5 sm:mb-6">
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`pb-3 text-sm font-bold border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mode === "signup"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`pb-3 text-sm font-bold border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mode === "login"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Log in
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            {mode === "signup" && (
              <>
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-2">
                    Diet
                  </label>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-border/70 pb-1">
                    {DIETS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDiet(d.value)}
                        className={`pb-1.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                          diet === d.value
                            ? "border-primary text-foreground"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      City
                    </label>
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
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      Default budget (₹)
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
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Delivery address
                  </label>
                  <input
                    required
                    minLength={5}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Flat, street, area"
                    className="w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-2">
                    Anything you can&apos;t eat?
                  </label>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-border/70 pb-1">
                    {ALLERGENS.map((a) => {
                      const active = allergens.has(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`pb-1.5 text-sm capitalize font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? "border-primary text-foreground"
                              : "border-transparent text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {formatAllergen(a)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-95 transition disabled:opacity-60 mt-2"
            >
              {busy
                ? "Please wait..."
                : mode === "signup"
                  ? "Create account"
                  : "Log in"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDemo}
              className="w-full rounded-full border border-border bg-card py-3 text-sm font-semibold hover:bg-secondary transition disabled:opacity-60"
            >
              Try a demo account
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="h-8 w-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
