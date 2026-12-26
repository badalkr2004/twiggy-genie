"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mic, Volume2, VolumeX } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CartPanel } from "@/components/cart-panel";
import { useApp } from "@/components/app-provider";
import {
  API_BASE,
  apiFetch,
  assetUrl,
  formatINR,
  type ChatMessage,
  type ConversationSummary,
  type Dish,
} from "@/lib/api";

interface GenieRestaurantCard {
  id: string;
  name: string;
  dishes: Dish[];
}

interface PendingConfirm {
  confirmationId: string;
  askedTwice?: boolean;
}

type FeedItem =
  | { id: string; kind: "user" | "bot"; text: string }
  | { id: string; kind: "restaurants"; restaurants: GenieRestaurantCard[] };

const PROMPTS = [
  "Dinner under ₹400",
  "Quick and spicy",
  "Best biryani near me",
  "What's in my cart?",
];

const PASTELS = ["pastel-sage", "pastel-butter", "pastel-peach", "pastel-sky"];

export default function GeniePage() {
  const router = useRouter();
  const { token, profile, loading, applyCart, setCartQty, refreshCart, toast } =
    useApp();

  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversationSummary[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<any>(null);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    setVoiceOn(localStorage.getItem("twiggy_voice") === "1");
  }, []);

  const loadHistory = useCallback(async () => {
    if (!token) return;
    try {
      const list = await apiFetch<ConversationSummary[]>("/conversations", {
        token,
      });
      setHistory(list);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [feed]);

  const speak = useCallback(
    (text: string) => {
      if (!voiceOn || typeof window === "undefined" || !window.speechSynthesis)
        return;
      window.speechSynthesis.cancel();
      const clean = text
        .replace(/[#*_`]/g, "")
        .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "")
        .trim();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "en-IN";
      utter.rate = 1.03;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang === "en-IN") ||
        voices.find((v) => v.lang.startsWith("en"));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    },
    [voiceOn],
  );

  async function sendText(rawText: string) {
    const content = rawText.trim();
    if (!content || !token || sending) return;
    setInput("");
    setSending(true);

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content },
    ];
    setMessages(nextMessages);
    setFeed((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, kind: "user", text: content },
    ]);

    const sentPending = pending;
    setPending(null);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId: conversationId || undefined,
          messages: nextMessages.slice(-20),
          pending: sentPending,
        }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Something went wrong (${res.status})`);
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const parts = (buffer + value).split("\n");
        buffer = parts.pop() || "";
        for (const line of parts) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "conversation") {
            setConversationId(ev.id);
          } else if (ev.type === "restaurants" && ev.restaurants?.length) {
            setFeed((prev) => [
              ...prev,
              {
                id: `${Date.now()}-r-${Math.random()}`,
                kind: "restaurants",
                restaurants: ev.restaurants.slice(0, 4),
              },
            ]);
          } else if (ev.type === "cart" && ev.cart) {
            applyCart(ev.cart);
          } else if (ev.type === "pending") {
            setPending(ev.pending);
          } else if (ev.type === "order") {
            toast("Order placed!", "success");
            refreshCart();
          } else if (ev.type === "reply") {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", content: ev.text },
            ]);
            setFeed((prev) => [
              ...prev,
              {
                id: `${Date.now()}-b-${Math.random()}`,
                kind: "bot",
                text: ev.text,
              },
            ]);
            speak(ev.text);
          }
        }
      }
      loadHistory();
    } catch (err) {
      const msg = (err as Error).message;
      setFeed((prev) => [
        ...prev,
        { id: `${Date.now()}-e`, kind: "bot", text: msg },
      ]);
      toast(msg, "error");
    } finally {
      setSending(false);
      refreshCart();
    }
  }

  async function selectPastChat(id: string) {
    if (!id || !token) return;
    try {
      const conv = await apiFetch<{
        id: string;
        messages: ChatMessage[];
      }>(`/conversations/${id}`, { token });
      setConversationId(conv.id);
      setPending(null);
      setMessages(conv.messages);
      setFeed(
        conv.messages.map((m, idx) => ({
          id: `${conv.id}-${idx}`,
          kind: m.role === "user" ? "user" : "bot",
          text: m.content,
        })),
      );
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  function newChat() {
    setConversationId(null);
    setMessages([]);
    setFeed([]);
    setPending(null);
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }

  function toggleVoiceReply() {
    setVoiceOn((prev) => {
      const next = !prev;
      localStorage.setItem("twiggy_voice", next ? "1" : "0");
      if (!next && typeof window !== "undefined") {
        window.speechSynthesis?.cancel();
      }
      return next;
    });
  }

  function toggleSpeak() {
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast("Voice input works best in Chrome, Edge, or Safari", "error");
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    if (!voiceOn) {
      setVoiceOn(true);
      localStorage.setItem("twiggy_voice", "1");
    }
    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    recRef.current = rec;
    setListening(true);

    let finalText = "";
    rec.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      setInput((finalText + interim).trim());
    };
    rec.onerror = (err: any) => {
      if (err.error !== "aborted") {
        toast(`Could not use mic: ${err.error}`, "error");
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) sendText(finalText.trim());
    };
    rec.start();
  }

  if (loading || !profile) return null;

  const flatDishesFromCard = (rests: GenieRestaurantCard[]) =>
    rests.flatMap((r) =>
      (r.dishes || []).slice(0, 2).map((d) => ({ ...d, restaurantName: r.name })),
    );

  return (
    <AppShell>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.8fr)] gap-5 items-start">
        {/* Left: Chat card */}
        <section className="soft-card p-5 sm:p-6 flex flex-col min-h-[600px] lg:h-[calc(100vh-180px)]">
          <div className="mb-3">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Hi, what sounds good tonight?
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceReply}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  voiceOn
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-border bg-card hover:bg-secondary"
                }`}
              >
                {voiceOn ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                Read replies aloud
              </button>

              <select
                value={conversationId || ""}
                onChange={(e) => selectPastChat(e.target.value)}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold outline-none focus:border-primary max-w-[180px]"
              >
                <option value="">Past chats</option>
                {history.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={newChat}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold hover:bg-secondary transition-colors"
              >
                New chat
              </button>
            </div>
          </div>

          {/* Scrollable feed */}
          <div className="flex-1 overflow-y-auto py-3 space-y-4 pr-1">
            {feed.length === 0 && (
              <p className="text-sm text-muted-foreground leading-relaxed max-w-md pt-2">
                Tell me what you&apos;re in the mood for, your budget, or how fast you want it. I&apos;ll only pick dishes that fit your{" "}
                <strong className="text-foreground">{profile.diet}</strong>{" "}
                profile in <strong className="text-foreground">{profile.city}</strong>.
              </p>
            )}

            {feed.map((item) => {
              if (item.kind === "user") {
                return (
                  <div key={item.id} className="flex justify-end">
                    <div className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background max-w-[82%]">
                      {item.text}
                    </div>
                  </div>
                );
              }
              if (item.kind === "bot") {
                return (
                  <div key={item.id} className="flex justify-start">
                    <p className="text-sm leading-relaxed text-foreground/90 max-w-[88%] whitespace-pre-wrap">
                      {item.text}
                    </p>
                  </div>
                );
              }
              if (item.kind !== "restaurants") return null;
              const cards = flatDishesFromCard(item.restaurants).slice(0, 4);
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {cards.map((d, idx) => (
                    <div
                      key={d.id}
                      className="rounded-[20px] border border-border bg-card p-3 flex flex-col"
                    >
                      <Link
                        href={`/restaurants/${d.restaurantId}`}
                        className={`${PASTELS[idx % PASTELS.length]} rounded-[14px] p-4 flex items-center justify-center mb-3`}
                      >
                        <img
                          src={assetUrl(d.imageUrl)}
                          alt={d.name}
                          className="h-24 w-24 rounded-full object-cover shadow-md ring-4 ring-white"
                        />
                      </Link>
                      <h3 className="font-bold text-sm">{d.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {d.restaurantName} &nbsp; {d.etaMinutes ?? 28} min
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-bold tabular-nums">
                          {formatINR(d.price)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (await setCartQty(d.id, 1)) {
                              toast(`Added ${d.name}`, "success");
                            }
                          }}
                          className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 transition"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:0.15s]" />
                <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:0.3s]" />
                <span>Looking up safe dishes for you...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick prompts */}
          <div className="flex flex-wrap gap-2 pt-3 border-t border-border/60 mb-3">
            {PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendText(p)}
                className="text-xs font-semibold text-foreground/80 hover:text-primary px-2.5 py-1 rounded-full hover:bg-accent transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendText(input);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleSpeak}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold transition ${
                listening
                  ? "bg-red-600 text-white mic-listening"
                  : "bg-sunny text-[#1b120b] hover:brightness-95"
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{listening ? "Stop" : "Speak"}</span>
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type what you feel like eating"
              className="flex-1 rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 transition disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>

        {/* Right: Sticky cart */}
        <CartPanel ctaLabel="Review order" ctaHref="/checkout" />
      </div>
    </AppShell>
  );
}
