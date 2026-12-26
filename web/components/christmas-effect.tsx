"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "twiggy_seasonal_fx";

type Season = "christmas" | "newyear" | "none";

function detectSeasonIST(now: Date = new Date()): { season: Season; year: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? now.getFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value ?? now.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? now.getDate());

  if (month === 12) return { season: "christmas", year };
  if (month === 1 && day <= 7) return { season: "newyear", year };
  return { season: "none", year };
}

const PARTICLES = [
  { left: 4, size: 14, dur: 11, delay: 0, drift: 26, opacity: 0.8, snow: "❄", ny: "✦" },
  { left: 11, size: 9, dur: 15, delay: -4, drift: -20, opacity: 0.65, snow: "•", ny: "•" },
  { left: 18, size: 16, dur: 13, delay: -7, drift: 32, opacity: 0.78, snow: "❅", ny: "✧" },
  { left: 26, size: 10, dur: 10, delay: -2, drift: -18, opacity: 0.72, snow: "•", ny: "★" },
  { left: 33, size: 15, dur: 16, delay: -9, drift: 22, opacity: 0.82, snow: "❄", ny: "✦" },
  { left: 41, size: 9, dur: 12, delay: -5, drift: -28, opacity: 0.6, snow: "•", ny: "•" },
  { left: 49, size: 14, dur: 14, delay: -1, drift: 30, opacity: 0.78, snow: "❅", ny: "✧" },
  { left: 57, size: 11, dur: 11, delay: -6, drift: -22, opacity: 0.68, snow: "•", ny: "★" },
  { left: 64, size: 16, dur: 17, delay: -11, drift: 24, opacity: 0.82, snow: "❄", ny: "✦" },
  { left: 72, size: 9, dur: 13, delay: -3, drift: -16, opacity: 0.65, snow: "•", ny: "•" },
  { left: 79, size: 15, dur: 12, delay: -8, drift: 28, opacity: 0.78, snow: "❅", ny: "✧" },
  { left: 86, size: 10, dur: 15, delay: -10, drift: -26, opacity: 0.68, snow: "•", ny: "★" },
  { left: 93, size: 14, dur: 11, delay: -2, drift: 18, opacity: 0.82, snow: "❄", ny: "✦" },
  { left: 8, size: 12, dur: 18, delay: -12, drift: 30, opacity: 0.65, snow: "❄", ny: "✧" },
  { left: 45, size: 12, dur: 19, delay: -14, drift: -24, opacity: 0.6, snow: "❅", ny: "✦" },
  { left: 76, size: 12, dur: 16, delay: -5, drift: 20, opacity: 0.65, snow: "❄", ny: "★" },
];

const CHRISTMAS_BULBS = ["#ef4444", "#22c55e", "#facc15", "#f97316", "#38bdf8"];
const NEW_YEAR_BULBS = ["#facc15", "#fbbf24", "#f97316", "#fb7185", "#fde68a"];

export function ChristmasEffect() {
  const [enabled, setEnabled] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [seasonal, setSeasonal] = useState<{ season: Season; year: number }>({
    season: "none",
    year: new Date().getFullYear(),
  });

  useEffect(() => {
    setMounted(true);
    setSeasonal(detectSeasonIST());
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "0") setEnabled(false);
  }, []);

  if (!mounted || seasonal.season === "none") return null;

  const isNewYear = seasonal.season === "newyear";
  const bulbs = isNewYear ? NEW_YEAR_BULBS : CHRISTMAS_BULBS;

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
          {/* Twinkling top lights: festive colors for Christmas, champagne gold for New Year */}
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
                    backgroundColor: bulbs[i % bulbs.length],
                    boxShadow: `0 0 8px ${bulbs[i % bulbs.length]}`,
                    animationDelay: `${(i % 5) * 0.35}s`,
                  }}
                />
              </div>
            ))}
          </div>

          {/* Gentle snowfall (Christmas) or gold confetti & sparkles (New Year) */}
          <div aria-hidden className="pointer-events-none">
            {PARTICLES.map((p, i) => (
              <span
                key={i}
                className={isNewYear ? "confetti-piece" : "snowflake"}
                style={{
                  left: `${p.left}%`,
                  fontSize: `${p.size}px`,
                  color: isNewYear ? NEW_YEAR_BULBS[i % NEW_YEAR_BULBS.length] : "#ffffff",
                  animationDuration: `${p.dur}s`,
                  animationDelay: `${p.delay}s`,
                  ["--flake-drift" as string]: `${p.drift}px`,
                  ["--flake-opacity" as string]: String(p.opacity),
                }}
              >
                {isNewYear ? p.ny : p.snow}
              </span>
            ))}
          </div>

          {/* Subtle floating Happy New Year pill on Jan 1–7 */}
          {isNewYear && (
            <div
              aria-hidden
              className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-40 hidden sm:inline-flex items-center gap-1.5 rounded-full bg-espresso/90 text-[#fde68a] border border-[#facc15]/40 px-4 py-1 text-xs font-extrabold shadow-lg backdrop-blur-sm"
            >
              <span>✨</span>
              <span>Happy New Year {seasonal.year}</span>
              <span>✨</span>
            </div>
          )}
        </>
      )}

      {/* Subtle corner toggle */}
      <button
        type="button"
        onClick={toggle}
        title={enabled ? "Pause festive effect" : "Turn on festive effect"}
        aria-label={enabled ? "Pause festive effect" : "Turn on festive effect"}
        className="fixed bottom-20 md:bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 backdrop-blur-sm px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-secondary transition-colors"
      >
        <span>{enabled ? (isNewYear ? "🎉" : "❄️") : "🌤️"}</span>
        <span className="hidden sm:inline">
          {enabled ? (isNewYear ? "New Year on" : "Snow on") : "Effects off"}
        </span>
      </button>
    </>
  );
}
