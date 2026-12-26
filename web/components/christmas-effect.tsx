"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "twiggy_christmas_snow";

const FLAKES = [
  { left: 4, size: 14, dur: 11, delay: 0, drift: 26, opacity: 0.8, char: "❄" },
  { left: 11, size: 9, dur: 15, delay: -4, drift: -20, opacity: 0.6, char: "•" },
  { left: 18, size: 16, dur: 13, delay: -7, drift: 32, opacity: 0.75, char: "❅" },
  { left: 26, size: 10, dur: 10, delay: -2, drift: -18, opacity: 0.7, char: "•" },
  { left: 33, size: 15, dur: 16, delay: -9, drift: 22, opacity: 0.8, char: "❄" },
  { left: 41, size: 8, dur: 12, delay: -5, drift: -28, opacity: 0.55, char: "•" },
  { left: 49, size: 14, dur: 14, delay: -1, drift: 30, opacity: 0.75, char: "❅" },
  { left: 57, size: 11, dur: 11, delay: -6, drift: -22, opacity: 0.65, char: "•" },
  { left: 64, size: 16, dur: 17, delay: -11, drift: 24, opacity: 0.8, char: "❄" },
  { left: 72, size: 9, dur: 13, delay: -3, drift: -16, opacity: 0.6, char: "•" },
  { left: 79, size: 15, dur: 12, delay: -8, drift: 28, opacity: 0.75, char: "❅" },
  { left: 86, size: 10, dur: 15, delay: -10, drift: -26, opacity: 0.65, char: "•" },
  { left: 93, size: 14, dur: 11, delay: -2, drift: 18, opacity: 0.8, char: "❄" },
  { left: 8, size: 12, dur: 18, delay: -12, drift: 30, opacity: 0.6, char: "❄" },
  { left: 45, size: 12, dur: 19, delay: -14, drift: -24, opacity: 0.55, char: "❅" },
  { left: 76, size: 12, dur: 16, delay: -5, drift: 20, opacity: 0.6, char: "❄" },
];

const BULB_COLORS = ["#ef4444", "#22c55e", "#facc15", "#f97316", "#38bdf8"];

export function ChristmasEffect() {
  const [enabled, setEnabled] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "0") setEnabled(false);
  }, []);

  if (!mounted) return null;

  function toggle() {
    setEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <>
      {enabled && (
        <>
          {/* Subtle twinkling fairy lights across the top edge */}
          <div
            aria-hidden
            className="pointer-events-none fixed top-0 left-0 right-0 z-40 flex items-start justify-around overflow-hidden px-2"
          >
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center">
                <span className="h-1.5 w-px bg-emerald-900/40 dark:bg-white/25" />
                <span
                  className="fairy-bulb h-2 w-2 rounded-full shadow-sm"
                  style={{
                    backgroundColor: BULB_COLORS[i % BULB_COLORS.length],
                    boxShadow: `0 0 8px ${BULB_COLORS[i % BULB_COLORS.length]}`,
                    animationDelay: `${(i % 5) * 0.35}s`,
                  }}
                />
              </div>
            ))}
          </div>

          {/* Gentle CSS snowfall */}
          <div aria-hidden className="pointer-events-none">
            {FLAKES.map((f, i) => (
              <span
                key={i}
                className="snowflake"
                style={{
                  left: `${f.left}%`,
                  fontSize: `${f.size}px`,
                  animationDuration: `${f.dur}s`,
                  animationDelay: `${f.delay}s`,
                  ["--flake-drift" as string]: `${f.drift}px`,
                  ["--flake-opacity" as string]: String(f.opacity),
                }}
              >
                {f.char}
              </span>
            ))}
          </div>
        </>
      )}

      {/* Subtle corner toggle so users can pause snowfall anytime */}
      <button
        type="button"
        onClick={toggle}
        title={enabled ? "Pause snow" : "Turn on snow"}
        aria-label={enabled ? "Pause snow" : "Turn on snow"}
        className="fixed bottom-20 md:bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 backdrop-blur-sm px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-secondary transition-colors"
      >
        <span>{enabled ? "❄️" : "🌤️"}</span>
        <span className="hidden sm:inline">{enabled ? "Snow on" : "Snow off"}</span>
      </button>
    </>
  );
}
