"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { VegMark } from "@/components/veg-mark";
import {
  apiFetch,
  assetUrl,
  formatAllergen,
  formatINR,
  type Address,
  type OrderPreview,
} from "@/lib/api";

type PayMethod = "upi" | "razorpay" | "cod";

export default function CheckoutPage() {
  const router = useRouter();
  const { token, profile, cart, loading, refreshCart, toast } = useApp();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PayMethod>("upi");
  const [bigOrderChecked, setBigOrderChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    if (!token) return;
    apiFetch<Address[]>("/addresses", { token })
      .then((list) => {
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def) setSelectedAddress(def.id);
      })
      .catch(() => {});
  }, [token]);

  if (loading || !profile) return null;

  const dietNote =
    profile.diet === "veg"
      ? "vegetarian"
      : profile.diet === "jain"
        ? "Jain"
        : profile.diet === "eggetarian"
          ? "eggetarian"
          : "all diets";
  const allergenNote = profile.allergens.length
    ? ` and no ${profile.allergens.map(formatAllergen).join(", no ")}`
    : "";

  async function handlePay() {
    if (!token || !cart.items.length) return;
    if (cart.needsExtraConfirmation && !bigOrderChecked) {
      toast("Please tick the big order confirmation box first", "error");
      return;
    }
    setBusy(true);
    try {
      const preview = await apiFetch<OrderPreview>("/orders/preview", {
        method: "POST",
        token,
      });

      if (method === "cod") {
        await apiFetch("/orders", {
          method: "POST",
          body: {
            confirmationId: preview.confirmationId,
            confirmHighValue: bigOrderChecked,
          },
          token,
        });
        await refreshCart();
        toast("Order placed! Pay cash at your door", "success");
        router.push("/orders");
        return;
      }

      // UPI or Card/Wallet -> Razorpay flow
      const rzpOrder = await apiFetch<{
        providerOrderId: string;
        amount: number;
        currency: string;
        keyId: string;
        mode: "live" | "mock";
      }>("/payments/razorpay/order", {
        method: "POST",
        body: { confirmationId: preview.confirmationId },
        token,
      });

      const RazorpayCtor = (window as any).Razorpay;
      if (rzpOrder.mode === "live" && RazorpayCtor) {
        const rzp = new RazorpayCtor({
          key: rzpOrder.keyId,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
          order_id: rzpOrder.providerOrderId,
          name: "Twiggy Genie",
          description: `${cart.restaurantName ?? "Order"} (${cart.items.length} items)`,
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiFetch("/payments/razorpay/verify", {
                method: "POST",
                body: {
                  razorpayOrderId: resp.razorpay_order_id,
                  razorpayPaymentId: resp.razorpay_payment_id,
                  razorpaySignature: resp.razorpay_signature,
                  confirmHighValue: bigOrderChecked,
                },
                token,
              });
              await refreshCart();
              toast("Payment verified & order placed!", "success");
              router.push("/orders");
            } catch (err) {
              toast((err as Error).message, "error");
            }
          },
          theme: { color: "#f97316" },
        });
        rzp.open();
      } else {
        // Local test mode when Razorpay live keys aren't configured
        await apiFetch("/orders", {
          method: "POST",
          body: {
            confirmationId: preview.confirmationId,
            confirmHighValue: bigOrderChecked,
          },
          token,
        });
        await refreshCart();
        toast("Order placed (Razorpay test mode)", "success");
        router.push("/orders");
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <Link
            href="/genie"
            className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary transition-colors"
          >
            Back to cart
          </Link>
          {cart.restaurantName && (
            <span className="text-sm text-muted-foreground">
              {cart.restaurantName}
              {cart.etaMinutes ? `, arriving in about ${cart.etaMinutes} min` : ""}
            </span>
          )}
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-6">
          Almost there
        </h1>

        {!cart.items.length ? (
          <div className="soft-card p-10 text-center">
            <p className="text-muted-foreground mb-4">Your cart is empty.</p>
            <Link
              href="/"
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Browse restaurants
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.95fr] gap-6 items-start">
            {/* Left column */}
            <div className="space-y-5">
              {/* Address card */}
              <div className="soft-card p-6">
                <h2 className="text-base font-bold mb-4">
                  Where should we bring it?
                </h2>
                <div className="space-y-3">
                  {addresses.length ? (
                    addresses.map((a) => (
                      <label
                        key={a.id}
                        className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                          selectedAddress === a.id
                            ? "border-primary/60 bg-accent/40"
                            : "border-border hover:bg-secondary/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="address"
                          checked={selectedAddress === a.id}
                          onChange={() => setSelectedAddress(a.id)}
                          className="mt-1 accent-blue-600"
                        />
                        <div>
                          <p className="font-bold text-sm">{a.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {a.street}, {a.city}
                          </p>
                        </div>
                      </label>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-primary/50 bg-accent/30 p-4">
                      <p className="font-bold text-sm">Default address</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {profile.address || profile.city}
                      </p>
                    </div>
                  )}

                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Note for the rider, like gate number"
                    className="w-full rounded-full border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Payment method card */}
              <div className="soft-card p-6">
                <h2 className="text-base font-bold mb-4">
                  How would you like to pay?
                </h2>
                <div className="space-y-3">
                  {[
                    {
                      id: "upi" as const,
                      title: "UPI",
                      desc: "Google Pay, PhonePe, Paytm",
                    },
                    {
                      id: "razorpay" as const,
                      title: "Card or wallet",
                      desc: "Secured by Razorpay",
                    },
                    {
                      id: "cod" as const,
                      title: "Cash on delivery",
                      desc: "Pay the rider at your door",
                    },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        method === opt.id
                          ? "border-primary/60 bg-accent/40"
                          : "border-border hover:bg-secondary/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="pay"
                        checked={method === opt.id}
                        onChange={() => setMethod(opt.id)}
                        className="mt-1 accent-blue-600"
                      />
                      <div>
                        <p className="font-bold text-sm">{opt.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {opt.desc}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right summary card */}
            <aside className="soft-card p-6 sticky top-6">
              <h2 className="text-base font-bold mb-4">Your order</h2>

              <div className="space-y-3 mb-4">
                {cart.items.map((item) => (
                  <div
                    key={item.dishId}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="pastel-peach h-11 w-11 shrink-0 rounded-full p-1 flex items-center justify-center">
                        <img
                          src={assetUrl("/images/biryani.jpg")}
                          alt={item.name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <VegMark type={item.vegType} />
                          <span className="text-sm font-bold truncate">
                            {item.name}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {item.qty} &times; {formatINR(item.price)}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold tabular-nums shrink-0">
                      {formatINR(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-xs font-bold text-[var(--safe)] border-b border-border/70 pb-3 mb-3">
                Checked: {dietNote}
                {allergenNote}
              </p>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Item total</span>
                  <span className="tabular-nums font-medium text-foreground">
                    {formatINR(cart.bill.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery</span>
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
                  <span>GST</span>
                  <span className="tabular-nums font-medium text-foreground">
                    {formatINR(cart.bill.taxes)}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-extrabold pt-3 mt-2 border-t border-border/70">
                  <span>To pay</span>
                  <span className="tabular-nums">
                    {formatINR(cart.bill.grandTotal)}
                  </span>
                </div>
              </div>

              {cart.needsExtraConfirmation && (
                <label className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[var(--pastel-butter)] p-3.5 text-xs font-semibold text-[#5c3d00] dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bigOrderChecked}
                    onChange={(e) => setBigOrderChecked(e.target.checked)}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    Big order, so please confirm: I&apos;ve checked the items and address.
                  </span>
                </label>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handlePay}
                className="mt-5 w-full rounded-full bg-primary py-3.5 text-sm font-extrabold text-primary-foreground hover:opacity-95 transition disabled:opacity-60 tabular-nums"
              >
                {busy
                  ? "Placing order..."
                  : method === "cod"
                    ? `Place order · ${formatINR(cart.bill.grandTotal)}`
                    : `Pay ${formatINR(cart.bill.grandTotal)}`}
              </button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
