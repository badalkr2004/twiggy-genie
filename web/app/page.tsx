"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Moon, Sun, Check } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { AppShell } from "@/components/app-shell";
import { DashboardSkeleton } from "@/components/skeletons";
import { VegMark } from "@/components/veg-mark";
import {
  apiFetch,
  assetUrl,
  formatINR,
  type Dish,
  type OrderRecord,
  type RestaurantSummary,
} from "@/lib/api";

const PASTELS = ["pastel-peach", "pastel-sage", "pastel-butter", "pastel-sky"];

const LANDING_DISHES = [
  { name: "Paneer tikka biryani", rest: "Spice Courtyard", eta: "28 min", price: 249, img: "/images/biryani.jpg", bg: "pastel-peach" },
  { name: "Masala dosa", rest: "Tulsi Tiffins", eta: "22 min", price: 135, img: "/images/south-indian.jpg", bg: "pastel-sage" },
  { name: "Millet power bowl", rest: "Green Bowl", eta: "35 min", price: 229, img: "/images/healthy.jpg", bg: "pastel-butter" },
  { name: "Veg Kolhapuri", rest: "Spice Courtyard", eta: "30 min", price: 219, img: "/images/north-indian.jpg", bg: "pastel-peach" },
];

function LandingView() {
  const router = useRouter();
  const { dark, toggleDark, setSession, toast } = useApp();
  const [busy, setBusy] = useState(false);

  async function tryDemo() {
    setBusy(true);
    try {
      const { token } = await apiFetch<{ token: string }>("/eval/token", {
        method: "POST",
        body: { diet: "veg", allergens: ["peanut"], city: "Pune", budget: 500 },
      });
      await setSession(token);
      toast("Welcome! Demo set to Veg, no peanuts in Pune", "success");
    } catch (err) {
      toast((err as Error).message, "error");
      router.push("/login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1220px] px-4 sm:px-6 py-4 sm:py-6">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4 mb-5">
          <Link href="/" className="flex items-center gap-2">
            <img
              src={dark ? "/twiggy-genie-dark.svg" : "/twiggy-genie-light.svg"}
              alt="Twiggy Genie"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary transition-colors"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{dark ? "Light mode" : "Dark mode"}</span>
            </button>
            <Link
              href="/login?mode=login"
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/login?mode=signup"
              className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 transition-opacity"
            >
              Sign up
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="rounded-[28px] bg-primary p-7 sm:p-12 text-foreground grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-8 items-center shadow-sm">
          <div>
            <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.04] tracking-tight text-[#1b120b]">
              Good food,
              <br />
              delivered your
              <br />
              way
            </h1>
            <p className="mt-4 max-w-md text-base sm:text-lg text-[#2d1607]/90 leading-relaxed">
              Order from restaurants near you. Tell us what you don&apos;t eat, and we&apos;ll keep it off your plate.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/login?mode=signup"
                className="rounded-full bg-sunny px-6 py-3 text-sm font-extrabold text-[#1b120b] hover:brightness-95 transition"
              >
                Order now
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={tryDemo}
                className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#1b120b] hover:bg-white/90 transition disabled:opacity-60"
              >
                {busy ? "Opening demo..." : "See it with a demo account"}
              </button>
            </div>
          </div>

          <div className="rounded-[24px] bg-[#fdebd2] p-5 sm:p-7 flex items-center justify-center shadow-inner">
            <img
              src={assetUrl("/images/biryani.jpg")}
              alt="Fresh biryani"
              className="h-60 w-60 sm:h-72 sm:w-72 rounded-full object-cover shadow-xl ring-8 ring-white"
            />
          </div>
        </section>

        {/* Popular tonight */}
        <section className="mt-10">
          <h2 className="text-2xl font-extrabold tracking-tight mb-4">Popular tonight</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {LANDING_DISHES.map((d) => (
              <div key={d.name} className="soft-card p-3 flex flex-col">
                <div className={`${d.bg} rounded-[18px] p-4 flex items-center justify-center mb-3`}>
                  <img
                    src={assetUrl(d.img)}
                    alt={d.name}
                    className="h-28 w-28 rounded-full object-cover shadow-md ring-4 ring-white"
                  />
                </div>
                <div className="px-1">
                  <h3 className="font-bold text-base">{d.name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {d.rest} &nbsp; {d.eta}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-bold tabular-nums">{formatINR(d.price)}</span>
                    <button
                      type="button"
                      onClick={tryDemo}
                      className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground hover:opacity-90 transition"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Meet Genie */}
        <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="soft-card p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Meet Genie, your ordering buddy
            </h2>
            <p className="mt-3 text-base text-muted-foreground max-w-md leading-relaxed">
              Type or say what you feel like. Genie picks dishes and fills your cart. Nothing is ordered until you say yes.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={tryDemo}
                className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:opacity-90 transition"
              >
                Ask Genie
              </button>
            </div>
          </div>

          <div className="soft-card p-6 sm:p-8 flex flex-col justify-between gap-4">
            <div className="self-end rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium">
              Something spicy under ₹300
            </div>
            <p className="text-sm text-muted-foreground">
              Here&apos;s a good one. No peanuts in it.
            </p>
            <div className="rounded-[20px] border border-border p-3 bg-card">
              <div className="pastel-peach rounded-[16px] p-4 flex items-center justify-center mb-3">
                <img
                  src={assetUrl("/images/biryani.jpg")}
                  alt="Paneer tikka biryani"
                  className="h-24 w-24 rounded-full object-cover shadow-md ring-4 ring-white"
                />
              </div>
              <div className="flex items-end justify-between px-1">
                <div>
                  <h4 className="font-bold">Paneer tikka biryani</h4>
                  <p className="text-xs text-muted-foreground">Spice Courtyard &middot; 28 min</p>
                  <p className="font-bold tabular-nums mt-1">₹249</p>
                </div>
                <button
                  type="button"
                  onClick={tryDemo}
                  className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom 3 pillars */}
        <section className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 pb-6">
          <div className="soft-card p-5">
            <h3 className="font-bold">Food that suits you</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Veg, Jain or allergy, we filter it for you.
            </p>
          </div>
          <div className="soft-card p-5">
            <h3 className="font-bold">You&apos;re in charge</h3>
            <p className="text-sm text-muted-foreground mt-1">
              We always ask before placing an order.
            </p>
          </div>
          <div className="soft-card p-5">
            <h3 className="font-bold">Watch it arrive</h3>
            <p className="text-sm text-muted-foreground mt-1">
              See your order move from kitchen to door.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function DashboardHome() {
  const { token, profile, cart, setCartQty, toast } = useApp();
  const [query, setQuery] = useState("");
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!token) return;
    const q = query.trim();
    Promise.all([
      apiFetch<Dish[]>(`/search${q ? `?query=${encodeURIComponent(q)}` : ""}`, { token }).then(setDishes).catch(() => {}),
      apiFetch<{ restaurants: RestaurantSummary[] }>(
        `/restaurants?open_only=true${q ? `&query=${encodeURIComponent(q)}` : ""}`,
        { token },
      ).then((d) => setRestaurants(d.restaurants)).catch(() => {}),
      apiFetch<OrderRecord[]>("/orders", { token }).then(setOrders).catch(() => {}),
    ]).finally(() => setFetching(false));
  }, [token, query]);

  const activeOrder = useMemo(
    () => orders.find((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"),
    [orders],
  );
  const featured = dishes[0];
  const displayName = profile?.email
    ? profile.email.split("@")[0].replace(/[^a-zA-Z]/g, "")
    : "there";
  const friendlyName = displayName.charAt(0).toUpperCase() + displayName.slice(1);

  return (
    <AppShell showPreferenceBar={false} orangeFrame>
      {/* Greeting + Search */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5 mb-5 mt-1">
        <div className="shrink-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Hello, {friendlyName}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {activeOrder
              ? "1 order is on its way"
              : `Filtered for ${profile?.diet}${profile?.allergens?.length ? `, no ${profile.allergens.join(", ")}` : ""} in ${profile?.city}`}
          </p>
        </div>

        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dishes or restaurants"
            className="w-full rounded-full border border-border bg-card py-3 pl-11 pr-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>
      </div>

      {/* 3-Column Bento Grid matching screens/web/Home.png */}
      {fetching ? (
        <DashboardSkeleton />
      ) : (
        <>
      <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.15fr_0.95fr] gap-4 mb-5">
        {/* Today's meals */}
        <div className="soft-card p-5">
          <h2 className="text-base font-bold mb-3">Today&apos;s meals</h2>
          <div className="space-y-3.5 text-sm">
            <div className="flex items-start gap-3">
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Breakfast, 9:00 am</p>
                <p className="font-bold">Masala dosa</p>
                <p className="text-xs text-muted-foreground">Delivered</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Lunch, 1:30 pm</p>
                <p className="font-bold">Millet power bowl</p>
                <p className="text-xs text-muted-foreground">Delivered</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className={`mt-1 h-2.5 w-2.5 rounded-full border-2 shrink-0 ${activeOrder ? "border-primary bg-primary/30" : "border-foreground/50"}`} />
              <div>
                <p className="text-xs text-muted-foreground">Dinner, 8:00 pm</p>
                <p className="font-bold">
                  {activeOrder?.items?.[0]?.name || featured?.name || "Pick something hot"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeOrder ? activeOrder.status.replace(/_/g, " ") : "Ready to order"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-1 h-2.5 w-2.5 rounded-full border-2 border-muted-foreground/40 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Tomorrow</p>
                <p className="font-bold">Plan your breakfast</p>
                <Link href="/genie" className="text-xs text-primary font-semibold hover:underline">
                  Ask Genie to suggest
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Center column: Your order + Ask Genie CTA */}
        <div className="flex flex-col gap-4">
          <div className="soft-card p-5">
            <h2 className="text-base font-bold mb-3">Your order</h2>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="pastel-sky rounded-2xl p-3.5">
                <p className="text-xs text-muted-foreground">Arrives in</p>
                <p className="text-xl font-extrabold tabular-nums mt-0.5">
                  {activeOrder ? "28 min" : "—"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeOrder ? "On time" : "No active order"}
                </p>
              </div>
              <div className="pastel-butter rounded-2xl p-3.5">
                <p className="text-xs text-muted-foreground">Bill</p>
                <p className="text-xl font-extrabold tabular-nums mt-0.5">
                  {activeOrder ? formatINR(activeOrder.total) : formatINR(cart.total)}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeOrder
                    ? `${activeOrder.items.length} item${activeOrder.items.length > 1 ? "s" : ""}`
                    : `${cart.items.length} in cart`}
                </p>
              </div>
            </div>
            <Link
              href="/orders"
              className="block pastel-mint rounded-2xl p-3.5 hover:brightness-95 transition"
            >
              <p className="text-xs text-muted-foreground">Rider</p>
              <p className="text-lg font-extrabold mt-0.5">
                {activeOrder ? "Ravi" : "View past orders"}
              </p>
              <p className="text-xs text-muted-foreground">
                {activeOrder ? "Picking up soon · Track live" : "Tap to see order history"}
              </p>
            </Link>
          </div>

          <div className="rounded-[22px] bg-primary p-5 flex items-center gap-4 text-[#1b120b] shadow-sm">
            <div className="h-16 w-16 shrink-0 rounded-2xl flex items-center justify-center shadow-lg ring-2 ring-white/90 overflow-hidden">
              <img
                src="/twiggy-gennie-icon.svg"
                alt="Genie"
                className="h-16 w-16 object-cover scale-110"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-extrabold text-lg leading-tight">
                Hungry? Just ask Genie
              </h3>
              <p className="text-xs text-[#2d1607]/90 mt-0.5 mb-2.5">
                Say what you feel like. It fills your cart.
              </p>
              <Link
                href="/genie"
                className="inline-flex w-full sm:w-auto items-center justify-center rounded-full bg-sunny px-6 py-2 text-sm font-extrabold text-[#1b120b] hover:brightness-95 transition"
              >
                Ask Genie
              </Link>
            </div>
          </div>
        </div>

        {/* Right column: Your cart */}
        <div className="soft-card p-5 flex flex-col">
          <h2 className="text-base font-bold mb-3">Your cart</h2>
          {cart.items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm text-muted-foreground mb-3">
                Your cart is empty right now.
              </p>
              <Link
                href="/genie"
                className="rounded-full bg-sunny px-5 py-2 text-sm font-bold text-[#1b120b]"
              >
                Pick with Genie
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-3 flex-1">
                {cart.items.slice(0, 4).map((item) => (
                  <div key={item.dishId} className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-600 text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-medium truncate">
                        {item.qty > 1 ? `${item.qty}× ` : ""}
                        {item.name}
                      </span>
                    </div>
                    <span className="font-bold tabular-nums shrink-0">
                      {formatINR(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>
              <Link
                href="/checkout"
                className="mt-5 flex w-full items-center justify-center rounded-full bg-sunny py-3 text-sm font-extrabold text-[#1b120b] hover:brightness-95 transition"
              >
                Checkout &middot; {formatINR(cart.bill.grandTotal)}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Featured hero dish card */}
      {featured && (
        <section className="soft-card p-4 sm:p-5 mb-7 transition-transform hover:-translate-y-0.5">
          <div className="pastel-peach rounded-[20px] p-5 sm:p-7 flex items-center justify-center mb-4">
            <img
              src={assetUrl(featured.imageUrl)}
              alt={featured.name}
              className="h-36 w-36 sm:h-44 sm:w-44 rounded-full object-cover shadow-lg ring-8 ring-white"
            />
          </div>
          <div className="flex flex-col gap-1 px-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {featured.name}
            </h2>
            <p className="text-sm text-muted-foreground">
              {featured.restaurantName} &middot; {featured.cuisine}
            </p>
            <p className="text-xs font-semibold mt-0.5">
              <span className="text-primary">
                {featured.spiceLevel >= 4 ? "Spicy" : featured.spiceLevel >= 2 ? "Medium spice" : "Mild"}
              </span>{" "}
              &nbsp; {featured.etaMinutes ?? 28} min &nbsp; Rated {featured.rating}
            </p>
            <button
              type="button"
              onClick={async () => {
                if (await setCartQty(featured.id, 1, { name: featured.name, price: featured.price, vegType: featured.vegType })) toast(`Added ${featured.name}`, "success");
              }}
              className="mt-3 flex w-full items-center justify-center rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-95 transition"
            >
              Add for {formatINR(featured.price)}
            </button>
          </div>
        </section>
      )}

      {/* Popular near you (dishes) */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold tracking-tight">Popular near you</h2>
          <Link href="/genie" className="text-sm font-semibold text-primary hover:underline">
            Ask Genie for more
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {dishes.slice(1, 5).map((d, idx) => (
            <div key={d.id} className="soft-card p-3 flex flex-col">
              <Link
                href={`/restaurants/${d.restaurantId}`}
                className={`${PASTELS[idx % PASTELS.length]} rounded-[18px] p-4 flex items-center justify-center mb-3`}
              >
                <img
                  src={assetUrl(d.imageUrl)}
                  alt={d.name}
                  className="h-28 w-28 rounded-full object-cover shadow-md ring-4 ring-white"
                />
              </Link>
              <div className="px-1 flex-1 flex flex-col">
                <div className="flex items-center gap-2">
                  <VegMark type={d.vegType} />
                  <h3 className="font-bold text-sm truncate">{d.name}</h3>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {d.restaurantName} &middot; {d.etaMinutes ?? 28} min
                </p>
                <div className="mt-auto pt-3 flex items-center justify-between">
                  <span className="font-bold tabular-nums">{formatINR(d.price)}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (await setCartQty(d.id, 1, { name: d.name, price: d.price, vegType: d.vegType })) toast(`Added ${d.name}`, "success");
                    }}
                    className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground hover:opacity-90 transition"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Open restaurants near you */}
      <section>
        <h2 className="text-xl font-extrabold tracking-tight mb-4">
          Restaurants open in {profile?.city}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {restaurants.slice(0, 9).map((r) => (
            <Link
              key={r.id}
              href={`/restaurants/${r.id}`}
              className="soft-card overflow-hidden group hover:border-primary/50 transition-all hover:-translate-y-0.5"
            >
              <div className="relative h-36 w-full overflow-hidden bg-secondary">
                <img
                  src={assetUrl(r.imageUrl)}
                  alt={r.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  Open
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-[#1b120b]/85 px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                  ★ {r.rating}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-bold text-base truncate">{r.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {r.cuisine} &middot; {r.etaMinutes} min &middot; {"₹".repeat(r.priceBand || 2)}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="rounded-full bg-[var(--safe-soft)] px-2.5 py-1 font-bold text-[var(--safe)]">
                    {r.safeDishes}/{r.totalDishes} dishes for you
                  </span>
                  {r.startingPrice && (
                    <span className="text-muted-foreground font-medium">
                      from {formatINR(r.startingPrice)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
        </>
      )}
    </AppShell>
  );
}

export default function HomePage() {
  const { token, loading } = useApp();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-10 w-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
      </div>
    );
  }
  return token ? <DashboardHome /> : <LandingView />;
}
