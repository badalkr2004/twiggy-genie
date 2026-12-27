"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  CloudRain,
  Coffee,
  Flame,
  Mic,
  Minus,
  Moon,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CartPanel } from "@/components/cart-panel";
import { ChatHistoryPopover } from "@/components/chat-history-popover";
import { RichText } from "@/components/rich-text";
import { VegMark } from "@/components/veg-mark";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useApp } from "@/components/app-provider";
import {
  API_BASE,
  apiFetch,
  assetUrl,
  formatAllergen,
  formatINR,
  type ChatBlock,
  type ChatMessage,
  type ChatRestaurantCard,
  type CityContext,
  type ConversationSummary,
  type Dish,
  type OrderPreview,
  type OrderRecord,
} from "@/lib/api";

interface PendingConfirm {
  confirmationId: string;
  askedTwice?: boolean;
}

type FeedItem =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "bot"; text: string }
  | { id: string; kind: "restaurants"; restaurants: ChatRestaurantCard[] }
  | { id: string; kind: "preview"; preview: OrderPreview }
  | { id: string; kind: "order"; order: OrderRecord };

const CRAVING_CARDS = [
  {
    title: "Under ₹400",
    sub: "Tasty & wallet-friendly",
    prompt: "Suggest a tasty meal under ₹400",
    img: "/images/north-indian.jpg",
    bg: "pastel-peach",
  },
  {
    title: "Quick & spicy",
    sub: "Here in under 35 min",
    prompt: "Something spicy delivered within 35 min",
    img: "/images/chinese.jpg",
    bg: "pastel-butter",
  },
  {
    title: "Best biryani",
    sub: "Top rated near you",
    prompt: "Find the best rated biryani near me",
    img: "/images/biryani.jpg",
    bg: "pastel-sage",
  },
  {
    title: "Light & fresh",
    sub: "Healthy grain bowls",
    prompt: "Show me a light healthy dinner",
    img: "/images/healthy.jpg",
    bg: "pastel-sky",
  },
];

const QUICK_CHIPS = [
  "Dinner under ₹400",
  "Quick and spicy",
  "Best biryani near me",
  "What's in my cart?",
];

const PASTELS = ["pastel-sage", "pastel-butter", "pastel-peach", "pastel-sky"];

function humanToolStatus(name?: string): string {
  switch (name) {
    case "search_restaurants":
      return "Looking through kitchens open near you…";
    case "get_menu":
      return "Checking what's fresh on the menu…";
    case "add_to_cart":
      return "Adding that to your cart…";
    case "view_cart":
      return "Checking what's in your cart…";
    case "preview_order":
      return "Double-checking your bill & diet…";
    case "list_orders":
    case "track_order":
      return "Checking your orders…";
    case "explain_dish_safety":
      return "Checking ingredients for your profile…";
    default:
      return "Finding the best picks for you…";
  }
}

function SpicePips({ level }: { level: number }) {
  const n = Math.max(1, Math.min(5, level || 1));
  return (
    <span className="inline-flex items-center gap-0.5" title={`Spice ${n}/5`}>
      <Flame className="h-3 w-3 text-primary" />
      <span className="text-[11px] font-semibold text-primary tabular-nums">
        {n >= 4 ? "Spicy" : n >= 2 ? "Med" : "Mild"}
      </span>
    </span>
  );
}

function ShimmerSkeletons({ status }: { status: string }) {
  return (
    <div className="space-y-3 animate-rise-in">
      <div className="inline-flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-foreground">
        <Sparkles className="h-3.5 w-3.5 animate-pulse" />
        <span>{status}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="rounded-[20px] border border-border bg-card p-3 space-y-3"
          >
            <div className="h-28 rounded-[14px] shimmer" />
            <div className="h-4 w-3/4 rounded-full shimmer" />
            <div className="h-3 w-1/2 rounded-full shimmer" />
            <div className="flex justify-between items-center pt-1">
              <div className="h-4 w-14 rounded-full shimmer" />
              <div className="h-7 w-16 rounded-full shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GeniePage() {
  const router = useRouter();
  const {
    token,
    profile,
    cart,
    loading,
    applyCart,
    setCartQty,
    refreshCart,
    toast,
  } = useApp();

  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversationSummary[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [statusText, setStatusText] = useState("Finding the best picks for you…");
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceProvider, setVoiceProvider] = useState<"sarvam" | "browser">("browser");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cityCtx, setCityCtx] = useState<CityContext | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<any>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voiceOnRef = useRef(false);
  const voiceProviderRef = useRef<"sarvam" | "browser">("browser");
  const abortRef = useRef<AbortController | null>(null);
  const restoredRef = useRef(false);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    stopAudio();
    setSending(false);
  }, [stopAudio]);

  const syncUrlConversation = useCallback((id: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("c", id);
    else url.searchParams.delete("c");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, []);

  useEffect(() => {
    if (!loading && !token) router.replace("/login");
  }, [loading, token, router]);

  useEffect(() => {
    const saved = localStorage.getItem("twiggy_voice") === "1";
    voiceOnRef.current = saved;
    setVoiceOn(saved);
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
    if (!token) return;
    apiFetch<CityContext>("/suggestions/context", { token })
      .then(setCityCtx)
      .catch(() => {});
    apiFetch<{ enabled: boolean; provider: "sarvam" | "browser" }>("/voice/config", { token })
      .then((cfg) => {
        voiceProviderRef.current = cfg.provider;
        setVoiceProvider(cfg.provider);
      })
      .catch(() => {
        voiceProviderRef.current = "browser";
        setVoiceProvider("browser");
      });
  }, [token, profile?.city]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [feed, sending]);

  const speak = useCallback(
    async (text: string) => {
      if (!voiceOnRef.current || typeof window === "undefined") return;
      stopAudio();
      // Build a short, natural spoken summary (fast TTS + no robotic bullet reading)
      const billMatch = text.match(/(?:total|grand\s*total|=)\s*₹?\s*([\d,]+(?:\.\d+)?)/i);
      const askPlace = /shall i place|confirm|place the order/i.test(text);
      const lines = text
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
        .replace(/[#*_`•]/g, "")
        .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "")
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l && !/^(spice|rating|eta|veg\b|peanut|dairy|soy|egg|gluten|shellfish|tree nut|subtotal|bill:|₹)/i.test(l));

      let clean = lines
        .slice(0, 2)
        .join(". ")
        .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, "$1 rupees")
        .replace(/\([^)]*\)/g, "")
        .replace(/[·—–|]/g, ", ")
        .replace(/\s+/g, " ")
        .trim();

      if (billMatch && !/rupees/i.test(clean)) {
        clean += `. Total is ${billMatch[1].replace(/,/g, "")} rupees.`;
      }
      if (askPlace && !/shall i place|confirm/i.test(clean)) {
        clean += " Shall I place it?";
      }
      clean = clean.replace(/\.\s*\./g, ".").replace(/,\s*\./g, ".").trim().slice(0, 220);
      if (!clean) return;

      if (voiceProviderRef.current === "sarvam" && token) {
        try {
          const { audioBase64, contentType } = await apiFetch<{
            audioBase64: string;
            contentType: string;
          }>("/voice/tts", {
            method: "POST",
            token,
            body: { text: clean, languageCode: "en-IN" },
          });
          const raw = window.atob(audioBase64);
          const bytes = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
          const blobUrl = URL.createObjectURL(
            new Blob([bytes], { type: contentType || "audio/wav" }),
          );
          const audio = new Audio(blobUrl);
          audioRef.current = audio;
          const cleanup = () => {
            URL.revokeObjectURL(blobUrl);
            if (audioRef.current === audio) audioRef.current = null;
          };
          audio.onended = cleanup;
          audio.onerror = cleanup;
          await audio.play();
          return;
        } catch (err) {
          console.warn("Sarvam TTS playback/fetch failed:", err);
          toast(`Voice reply error: ${(err as Error).message}`, "error");
        }
      }

      if (!window.speechSynthesis) return;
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
    [token, stopAudio],
  );

  async function sendText(rawText: string) {
    const content = rawText.trim();
    if (!content || !token || sending) return;
    setInput("");
    setSending(true);
    setStatusText("Finding the best picks for you…");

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

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        signal: ac.signal,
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
      let turnRestaurantsId: string | null = null;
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
            syncUrlConversation(ev.id);
          } else if (ev.type === "tool") {
            setStatusText(humanToolStatus(ev.name));
          } else if (ev.type === "restaurants" && ev.restaurants?.length) {
            const cards = ev.restaurants.slice(0, 4);
            if (turnRestaurantsId) {
              const targetId = turnRestaurantsId;
              setFeed((prev) =>
                prev.map((item) =>
                  item.id === targetId
                    ? { ...item, restaurants: cards }
                    : item,
                ),
              );
            } else {
              const nextId = `${Date.now()}-r-${Math.random()}`;
              turnRestaurantsId = nextId;
              setFeed((prev) => [
                ...prev,
                { id: nextId, kind: "restaurants", restaurants: cards },
              ]);
            }
          } else if (ev.type === "cart" && ev.cart) {
            applyCart(ev.cart);
          } else if (ev.type === "preview" && ev.preview) {
            setFeed((prev) => [
              ...prev,
              {
                id: `${Date.now()}-p-${Math.random()}`,
                kind: "preview",
                preview: ev.preview,
              },
            ]);
          } else if (ev.type === "pending") {
            setPending(ev.pending);
          } else if (ev.type === "order" && ev.order) {
            setFeed((prev) => [
              ...prev,
              {
                id: `${Date.now()}-o-${Math.random()}`,
                kind: "order",
                order: ev.order,
              },
            ]);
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
      if ((err as Error).name === "AbortError" || ac.signal.aborted) {
        loadHistory();
        return;
      }
      const msg = (err as Error).message;
      setFeed((prev) => [
        ...prev,
        { id: `${Date.now()}-e`, kind: "bot", text: msg },
      ]);
      toast(msg, "error");
    } finally {
      if (abortRef.current === ac) abortRef.current = null;
      setSending(false);
      refreshCart();
    }
  }

  const selectPastChat = useCallback(
    async (id: string) => {
      if (!id || !token) return;
      stopGeneration();
      try {
        const conv = await apiFetch<{
          id: string;
          messages: ChatMessage[];
        }>(`/conversations/${id}`, { token });
        setConversationId(conv.id);
        syncUrlConversation(conv.id);
        setPending(null);
        // Keep LLM message context text-only (no bloated JSON card payloads).
        setMessages(
          conv.messages.map((m) => ({ role: m.role, content: m.content })),
        );
        const restored: FeedItem[] = [];
        conv.messages.forEach((m, idx) => {
          if (m.role === "user") {
            restored.push({
              id: `${conv.id}-${idx}-u`,
              kind: "user",
              text: m.content,
            });
            return;
          }
          (m.blocks ?? []).forEach((b: ChatBlock, bIdx: number) => {
            if (b.kind === "restaurants") {
              restored.push({
                id: `${conv.id}-${idx}-b${bIdx}`,
                kind: "restaurants",
                restaurants: b.restaurants,
              });
            } else if (b.kind === "preview") {
              restored.push({
                id: `${conv.id}-${idx}-b${bIdx}`,
                kind: "preview",
                preview: b.preview,
              });
            } else if (b.kind === "order") {
              restored.push({
                id: `${conv.id}-${idx}-b${bIdx}`,
                kind: "order",
                order: b.order,
              });
            }
          });
          if (m.content) {
            restored.push({
              id: `${conv.id}-${idx}-t`,
              kind: "bot",
              text: m.content,
            });
          }
        });
        setFeed(restored);
      } catch (err) {
        syncUrlConversation(null);
        toast((err as Error).message, "error");
      }
    },
    [token, syncUrlConversation, stopGeneration, toast],
  );

  // Restore active conversation from ?c=<id> on refresh.
  useEffect(() => {
    if (!token || restoredRef.current) return;
    restoredRef.current = true;
    const paramId = new URLSearchParams(window.location.search).get("c");
    if (paramId) selectPastChat(paramId);
  }, [token, selectPastChat]);

  async function deletePastChat(id: string) {
    if (!id || !token) return;
    try {
      await apiFetch(`/conversations/${id}`, { method: "DELETE", token });
      setHistory((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) {
        newChat();
      }
      toast("Chat deleted", "success");
    } catch (err) {
      toast((err as Error).message, "error");
      throw err;
    }
  }

  function newChat() {
    stopGeneration();
    setConversationId(null);
    syncUrlConversation(null);
    setMessages([]);
    setFeed([]);
    setPending(null);
  }

  function toggleVoiceReply() {
    setVoiceOn((prev) => {
      const next = !prev;
      voiceOnRef.current = next;
      localStorage.setItem("twiggy_voice", next ? "1" : "0");
      if (!next) stopAudio();
      return next;
    });
  }

  async function toggleSpeak() {
    if (transcribing) return;

    // Sarvam AI high-quality STT via MediaRecorder (works in all browsers + great Hinglish)
    if (voiceProvider === "sarvam" && token && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      if (listening && mediaRecRef.current) {
        mediaRecRef.current.stop();
        return;
      }
      stopAudio();
      if (!voiceOnRef.current) {
        voiceOnRef.current = true;
        setVoiceOn(true);
        localStorage.setItem("twiggy_voice", "1");
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType =
          typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/mp4")
              ? "audio/mp4"
              : "audio/webm";
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks: BlobPart[] = [];
        mediaRecRef.current = recorder;
        setListening(true);

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        // Auto-stop on pause using lightweight Web Audio silence detection (VAD)
        let silenceTimer: number | null = null;
        let hasSpoken = false;
        let vadInterval: number | null = null;
        let audioCtx: AudioContext | null = null;
        let maxTimer: number | null = null;

        const cleanupVad = () => {
          if (vadInterval !== null) {
            window.clearInterval(vadInterval);
            vadInterval = null;
          }
          if (maxTimer !== null) {
            window.clearTimeout(maxTimer);
            maxTimer = null;
          }
          if (audioCtx) {
            audioCtx.close().catch(() => {});
            audioCtx = null;
          }
        };

        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new AudioCtx();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);

          vadInterval = window.setInterval(() => {
            if (recorder.state !== "recording") return;
            analyser.getByteTimeDomainData(data);
            let sumSq = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / data.length);
            if (rms > 0.025) {
              hasSpoken = true;
              silenceTimer = null;
            } else if (hasSpoken) {
              if (silenceTimer === null) silenceTimer = Date.now();
              else if (Date.now() - silenceTimer > 800) {
                cleanupVad();
                if (recorder.state === "recording") recorder.stop();
              }
            }
          }, 100);

          // Safety cap: stop after 20 seconds max
          maxTimer = window.setTimeout(() => {
            cleanupVad();
            if (recorder.state === "recording") recorder.stop();
          }, 20_000);
        } catch {
          // If AudioContext fails, user can still tap Stop manually
        }

        recorder.onstop = async () => {
          cleanupVad();
          stream.getTracks().forEach((t) => t.stop());
          setListening(false);
          mediaRecRef.current = null;
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size < 200) return;
          setTranscribing(true);
          try {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            let binary = "";
            for (const b of bytes) binary += String.fromCharCode(b);
            const audioBase64 = window.btoa(binary);
            const { transcript } = await apiFetch<{ transcript: string }>("/voice/stt", {
              method: "POST",
              token,
              body: { audioBase64, mimeType, languageCode: "unknown" },
            });
            if (transcript) {
              setInput(transcript);
              sendText(transcript);
            } else {
              toast("Could not catch that — try speaking again", "error");
            }
          } catch (err) {
            toast((err as Error).message, "error");
          } finally {
            setTranscribing(false);
          }
        };
        recorder.start();
        return;
      } catch (err) {
        setListening(false);
        toast(`Could not access mic: ${(err as Error).message}`, "error");
        return;
      }
    }

    // Browser fallback (Web Speech API)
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
    stopAudio();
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

  const qtyOf = (dishId: string) =>
    cart.items.find((i) => i.dishId === dishId)?.qty ?? 0;

  const flatDishesFromCard = (rests: ChatRestaurantCard[]) =>
    rests.flatMap((r) =>
      (r.dishes || []).slice(0, 2).map((d) => ({ ...d, restaurantName: r.name })),
    );

  const itemCount = cart.items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-background">
      {/* Slim pinned top bar */}
      <header className="shrink-0 border-b border-border/70 bg-card/95 backdrop-blur-md z-30">
        <div className="mx-auto max-w-[1280px] px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Back to Home"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background hover:bg-secondary transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl overflow-hidden shadow-sm">
              <img
                src="/twiggy-gennie-icon.svg"
                alt="Genie"
                className="h-9 w-9 object-cover scale-110"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight leading-tight truncate">
                Ask Genie
              </h1>
              <p className="hidden sm:block text-[11px] text-muted-foreground truncate">
                {profile.diet}
                {profile.allergens.length
                  ? `, no ${profile.allergens.map(formatAllergen).join(", ")}`
                  : ""}{" "}
                &middot; {profile.city}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceReply}
              aria-label={voiceOn ? "Turn off read aloud" : "Turn on read aloud"}
              className={`inline-flex items-center gap-1.5 rounded-full border p-2 sm:px-3 sm:py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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
              <span className="hidden md:inline">Read aloud</span>
            </button>

            <ChatHistoryPopover
              history={history}
              activeId={conversationId}
              onSelect={selectPastChat}
              onDelete={deletePastChat}
              onNewChat={newChat}
            />

            <button
              type="button"
              onClick={newChat}
              className="hidden sm:inline-flex rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-secondary transition-colors cursor-pointer"
            >
              New
            </button>

            {/* Mobile / Tablet cart drawer trigger */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open cart"
              className="relative flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tabular-nums">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main full-height workspace: ONE scroll area for chat + independent cart sidebar on desktop */}
      <div className="flex-1 min-h-0 flex mx-auto w-full max-w-[1280px] overflow-hidden">
        <section className="flex-1 min-w-0 min-h-0 flex flex-col">
          {/* Single scrollable message feed */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5">
            {feed.length === 0 && (
              <div className="animate-rise-in space-y-5 py-2 max-w-3xl mx-auto">
                <div className="rounded-[24px] bg-gradient-to-br from-accent/80 via-background to-[var(--pastel-butter)]/50 border border-border p-5 sm:p-6">
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 shrink-0 rounded-2xl overflow-hidden shadow-md animate-float flex items-center justify-center">
                      <img
                        src="/twiggy-gennie-icon.svg"
                        alt="Genie"
                        className="h-12 w-12 object-cover scale-110"
                      />
                    </div>
                    <div className="min-w-0">
                      {cityCtx && (
                        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-card/90 border border-border/70 px-2.5 py-0.5 text-[11px] font-bold text-foreground shadow-xs">
                          {cityCtx.icon === "rain" ? (
                            <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                          ) : cityCtx.icon === "cloud" ? (
                            <Cloud className="h-3.5 w-3.5 text-slate-500" />
                          ) : cityCtx.icon === "sun" ? (
                            <Sun className="h-3.5 w-3.5 text-amber-500" />
                          ) : cityCtx.icon === "coffee" ? (
                            <Coffee className="h-3.5 w-3.5 text-amber-700" />
                          ) : (
                            <Moon className="h-3.5 w-3.5 text-indigo-500" />
                          )}
                          <span className="capitalize">{cityCtx.weatherLabel}</span>
                          <span className="text-muted-foreground">&middot;</span>
                          <span className="text-muted-foreground capitalize">
                            {cityCtx.mealSlot.replace("-", " ")}
                          </span>
                        </div>
                      )}
                      <h2 className="text-lg font-extrabold tracking-tight">
                        {cityCtx?.headline ?? "What are you craving tonight?"}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-1 max-w-md leading-relaxed">
                        {cityCtx?.subline ?? (
                          <>
                            Tap a mood below, type in English or Hinglish, or hit{" "}
                            <strong className="text-foreground">Speak</strong>.
                          </>
                        )}
                      </p>
                      {cityCtx?.prompts?.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {cityCtx.prompts.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => sendText(p)}
                              className="rounded-full border border-border bg-card/90 px-3 py-1 text-[11px] font-semibold hover:border-primary hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Visual tappable craving cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {CRAVING_CARDS.map((c, idx) => (
                    <button
                      key={c.title}
                      type="button"
                      onClick={() => sendText(c.prompt)}
                      style={{ animationDelay: `${idx * 60}ms` }}
                      className="animate-rise-in group rounded-[20px] border border-border bg-card p-2.5 text-left transition-all hover:-translate-y-1 hover:border-primary/60 hover:shadow-md"
                    >
                      <div
                        className={`${c.bg} rounded-[14px] p-3 flex items-center justify-center mb-2.5`}
                      >
                        <img
                          src={assetUrl(c.img)}
                          alt={c.title}
                          className="h-16 w-16 rounded-full object-cover shadow-md ring-4 ring-white transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <p className="font-bold text-sm px-0.5">{c.title}</p>
                      <p className="text-[11px] text-muted-foreground px-0.5">
                        {c.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {feed.map((item) => {
              if (item.kind === "user") {
                return (
                  <div
                    key={item.id}
                    className="flex justify-end animate-rise-in"
                  >
                    <div className="rounded-2xl rounded-br-sm bg-foreground px-4 py-2.5 text-sm font-medium text-background max-w-[82%] shadow-sm">
                      {item.text}
                    </div>
                  </div>
                );
              }

              if (item.kind === "bot") {
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 animate-rise-in"
                  >
                    <span className="mt-0.5 h-7 w-7 shrink-0 rounded-lg overflow-hidden shadow-sm">
                      <img
                        src="/twiggy-gennie-icon.svg"
                        alt="Genie"
                        className="h-7 w-7 object-cover scale-110"
                      />
                    </span>
                    <div className="rounded-2xl rounded-tl-sm border border-border bg-background/70 px-4 py-3 max-w-[88%]">
                      <RichText text={item.text} />
                    </div>
                  </div>
                );
              }

              if (item.kind === "restaurants") {
                const cards = flatDishesFromCard(item.restaurants).slice(0, 4);
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pl-0 sm:pl-9"
                  >
                    {cards.map((d, idx) => {
                      const qty = qtyOf(d.id);
                      return (
                        <div
                          key={d.id}
                          style={{ animationDelay: `${idx * 70}ms` }}
                          className="animate-rise-in group rounded-[22px] border border-border bg-card p-3 flex flex-col transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                        >
                          <Link
                            href={`/restaurants/${d.restaurantId}`}
                            className={`relative ${PASTELS[idx % PASTELS.length]} rounded-[16px] p-4 flex items-center justify-center mb-3 overflow-hidden`}
                          >
                            <img
                              src={assetUrl(d.imageUrl)}
                              alt={d.name}
                              className="h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-white transition-transform duration-300 group-hover:scale-105"
                            />
                            {d.jainFriendly && (
                              <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shadow-sm">
                                Jain ✓
                              </span>
                            )}
                            <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#1b120b]/80 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                              {d.rating}
                            </span>
                          </Link>

                          <div className="px-1 flex-1 flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <VegMark type={d.vegType} />
                              <h3 className="font-bold text-sm truncate">
                                {d.name}
                              </h3>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {d.restaurantName}
                            </p>
                            <div className="mt-1.5 flex items-center gap-3 text-[11px] text-muted-foreground">
                              <SpicePips level={d.spiceLevel} />
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {d.etaMinutes ?? 28} min
                              </span>
                            </div>

                            <div className="mt-auto pt-3 flex items-center justify-between">
                              <span className="text-base font-extrabold tabular-nums">
                                {formatINR(d.price)}
                              </span>
                              {qty > 0 ? (
                                <div className="inline-flex items-center gap-2 rounded-full bg-primary px-2 py-1 text-primary-foreground shadow-sm">
                                  <button
                                    type="button"
                                    onClick={() => setCartQty(d.id, qty - 1)}
                                    className="p-0.5 hover:opacity-80"
                                    aria-label="Decrease quantity"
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
                                    aria-label="Increase quantity"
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
                                  className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 active:scale-95 transition shadow-sm"
                                >
                                  Add
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }

              if (item.kind === "preview") {
                const p = item.preview;
                const b = p.bill;
                const isExpired =
                  !p.expiresAt || new Date(p.expiresAt).getTime() <= Date.now();
                return (
                  <div
                    key={item.id}
                    className={`animate-rise-in sm:ml-9 rounded-[22px] border bg-card p-5 shadow-md space-y-3 ${
                      isExpired ? "border-border opacity-85" : "border-primary/35"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-primary uppercase tracking-wide">
                          {isExpired ? "Saved preview" : "Ready to order"}
                        </p>
                        <h3 className="text-base font-extrabold">
                          {p.restaurantName || "Your order"}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          isExpired
                            ? "bg-secondary text-muted-foreground"
                            : "bg-[var(--safe-soft)] text-[var(--safe)]"
                        }`}
                      >
                        {isExpired ? (
                          <Clock className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        {isExpired ? "Expired" : "Checked"}
                      </span>
                    </div>

                    <div className="divide-y divide-border/70 text-sm">
                      {p.items.map((i) => (
                        <div
                          key={i.dishId}
                          className="py-1.5 flex justify-between"
                        >
                          <span>
                            <strong>{i.qty}×</strong> {i.name}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatINR(i.price * i.qty)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {b && (
                      <div className="rounded-xl bg-background/80 p-3 text-xs space-y-1">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Items + delivery + fee + GST</span>
                          <span className="tabular-nums font-medium text-foreground">
                            {formatINR(b.grandTotal)}
                          </span>
                        </div>
                      </div>
                    )}

                    {p.needsExtraConfirmation && (
                      <p className="rounded-xl bg-[var(--pastel-butter)] px-3 py-2 text-xs font-semibold text-[#5c3d00] dark:text-amber-200">
                        This is a big order (above ₹2,000), so we&apos;ll ask you to confirm one more time.
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {isExpired ? (
                        <button
                          type="button"
                          disabled
                          className="flex-1 rounded-full bg-primary py-2.5 px-4 text-sm font-bold text-primary-foreground opacity-50"
                        >
                          Preview expired
                        </button>
                      ) : (
                        <Link
                          href="/checkout"
                          className="flex-1 inline-flex items-center justify-center rounded-full bg-primary py-2.5 px-4 text-sm font-bold text-primary-foreground hover:opacity-95 active:scale-[0.98] transition text-center"
                        >
                          Pay &amp; place order
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={sending || isExpired}
                        onClick={() => sendText("yes")}
                        className="rounded-full border border-border bg-card py-2.5 px-4 text-sm font-semibold hover:bg-secondary transition disabled:opacity-50 cursor-pointer"
                      >
                        Quick confirm
                      </button>
                    </div>
                  </div>
                );
              }

              if (item.kind === "order") {
                const o = item.order;
                return (
                  <div
                    key={item.id}
                    className="animate-rise-in sm:ml-9 rounded-[22px] border border-emerald-500/40 bg-[var(--safe-soft)] p-5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                        <CheckCircle2 className="h-6 w-6" />
                      </span>
                      <div>
                        <h3 className="font-extrabold text-sm">
                          Order confirmed!
                        </h3>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          #{o.orderId.slice(0, 6).toUpperCase()} &middot;{" "}
                          {formatINR(o.total)}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/orders"
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition shrink-0"
                    >
                      Track live
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              }

              return null;
            })}

            {sending && <ShimmerSkeletons status={statusText} />}
            <div ref={endRef} />
          </div>

          {/* Pinned bottom composer dock */}
          <div className="shrink-0 border-t border-border/70 bg-background/95 backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3 space-y-2">
            {/* Quick suggestion chips (horizontal scroll on mobile, no pile-up) */}
            {feed.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                {QUICK_CHIPS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendText(p)}
                    className="shrink-0 text-xs font-semibold rounded-full border border-border bg-card hover:border-primary hover:bg-accent hover:text-accent-foreground px-3 py-1 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendText(input);
              }}
              className="flex w-full min-w-0 items-center gap-2"
            >
              <button
                type="button"
                onClick={toggleSpeak}
                disabled={transcribing}
                aria-label={listening ? "Stop voice input" : transcribing ? "Transcribing audio" : "Speak"}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full p-2.5 sm:px-4 sm:py-2.5 text-sm font-bold transition shadow-sm cursor-pointer disabled:opacity-60 ${
                  listening
                    ? "bg-red-600 text-white mic-listening"
                    : "bg-sunny text-[#1b120b] hover:brightness-95"
                }`}
              >
                <Mic className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">
                  {listening ? "Stop" : transcribing ? "..." : "Speak"}
                </span>
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type what you feel like eating…"
                className="min-w-0 flex-1 rounded-full border border-border bg-card px-3.5 sm:px-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3.5 sm:px-5 py-2.5 text-sm font-bold text-background hover:opacity-90 active:scale-95 transition cursor-pointer"
                  aria-label="Stop generating"
                >
                  <Square className="h-3.5 w-3.5 fill-current shrink-0" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="shrink-0 rounded-full bg-primary px-4 sm:px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 active:scale-95 transition disabled:opacity-50"
                >
                  Send
                </button>
              )}
            </form>
          </div>
        </section>

        {/* Right: Independent desktop cart column */}
        <div className="hidden lg:block w-[340px] xl:w-[370px] shrink-0 border-l border-border/70 bg-background/60 overflow-y-auto p-4">
          <CartPanel ctaLabel="Review order" ctaHref="/checkout" />
        </div>
      </div>

      {/* Mobile / Tablet slide-up cart drawer */}
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-[24px] max-h-[82dvh] overflow-y-auto p-0 bg-background"
        >
          <SheetHeader className="px-5 pt-4 pb-2 border-b border-border/60">
            <SheetTitle className="text-base font-extrabold">
              Your cart
            </SheetTitle>
          </SheetHeader>
          <div className="p-4">
            <CartPanel ctaLabel="Review order" ctaHref="/checkout" />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
