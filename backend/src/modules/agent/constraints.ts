import type { Diner } from '../../guardrails/index.js';

const ALLERGENS = ['peanut', 'dairy', 'gluten', 'soy', 'tree nut', 'egg', 'shellfish'];

function parseAmount(raw: string): number | undefined {
  const cleaned = raw.replace(/,/g, '').trim().toLowerCase();
  if (cleaned.endsWith('k')) {
    const n = Number(cleaned.slice(0, -1));
    return Number.isFinite(n) ? Math.round(n * 1000) : undefined;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Limits the user states in chat. They can only tighten the profile. */
export function applyConstraints(profile: Diner, userText: string) {
  const text = userText.toLowerCase();
  const stated = ALLERGENS.filter(a => {
    const word = a === 'tree nut' ? '(tree ?)?nuts?' : `${a}s?`;
    return new RegExp(`(no|without|avoid|allergic to) ${word}\\b|\\b${a}[ -]free`).test(text);
  }).map(a => a.replace(' ', '_'));

  let diet = profile.diet;
  const negatedJain = /\b(not|no|never|hate)\s+jain\b/.test(text);
  const negatedVeg = /\b(not|no|never|hate)\s+(veg|vegetarian)\b/.test(text);
  if (/\bjain\b/.test(text) && !negatedJain) diet = 'jain';
  else if (/\b(vegetarian|i am veg|i'm veg|pure veg)\b/.test(text) && !negatedVeg && diet !== 'jain') diet = 'veg';

  const moneyMatch = [...text.matchAll(/(?:under|below|within|max(?:imum)?|budget(?: of| is)?|less than)\s*(?:₹|rs\.?\s*)?([\d,]+(?:\.\d+)?k?)(?!\d|\s*min)/g)].at(-1);
  const time = [...text.matchAll(/(?:in|within|under|max)\s*(\d+)\s*min/g)].at(-1);
  return {
    diner: { ...profile, diet, allergens: [...new Set([...profile.allergens, ...stated])] },
    maxTotal: moneyMatch ? parseAmount(moneyMatch[1]) : undefined,
    maxEta: time ? Number(time[1]) : undefined,
  };
}
