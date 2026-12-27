import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client.js";
import { orders } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { authService } from "../src/modules/auth/auth.service.js";
import { chat, type Pending } from "../src/modules/agent/agent.service.js";
import { applyConstraints } from "../src/modules/agent/constraints.js";
import type { Llm } from "../src/modules/agent/llm.js";

await seed();
const diner = await authService.authenticate(
  await authService.createEvalUser({
    diet: "veg",
    allergens: [],
    city: "Pune",
    budget: 500,
  }),
);
let step = 0,
  dishId = "";
const call = (name: string, args: object) => ({
  role: "assistant",
  content: null,
  tool_calls: [
    {
      id: String(step),
      type: "function" as const,
      function: { name, arguments: JSON.stringify(args) },
    },
  ],
});
const fake: Llm = async (messages) => {
  step++;
  if (step === 1) return call("search_restaurants", {});
  if (step === 2) {
    dishId = JSON.parse(messages.at(-1)!.content!).restaurants[0].dishes[0].id;
    return call("add_to_cart", { dish_id: dishId });
  }
  if (step === 3) return call("preview_order", {});
  return { role: "assistant", content: "Shall I place it?" };
};
const events: any[] = [];
const emit = (e: object) => void events.push(e);
await chat(
  diner,
  { messages: [{ role: "user", content: "dinner" }] },
  emit,
  fake,
);
const pending: Pending = events.find((e) => e.type === "pending").pending;

// 1. Saying "no" after preview must NOT place an order
const noEvents: any[] = [];
await chat(
  diner,
  { messages: [{ role: "user", content: "no" }], pending },
  (e) => void noEvents.push(e),
  async () => ({ role: "assistant", content: "Okay, cancelled." }),
);
assert.equal(
  (await db.select().from(orders).where(eq(orders.userId, diner.userId))).length,
  0,
  "order must not be placed when user says no",
);

// 2. Saying "yes" places the order
await chat(
  diner,
  { messages: [{ role: "user", content: "yes" }], pending },
  emit,
  fake,
);
assert.match(events.at(-1).text, /Order placed/);

// 3. Stated allergy in chat tightens profile even when saved profile has none
const tightened = applyConstraints(diner, "dinner please, no peanuts and avoid dairy");
assert.ok(tightened.diner.allergens.includes("peanut"));
assert.ok(tightened.diner.allergens.includes("dairy"));
assert.deepEqual(diner.allergens, []); // original profile untouched

// 4. Search loop cap: repeated different search_restaurants calls cap at 2 and emit 1 grid
let searchStep = 0;
const spamSearchLlm: Llm = async () => {
  searchStep++;
  if (searchStep <= 4) {
    return {
      role: "assistant",
      content: null,
      tool_calls: [
        {
          id: `s${searchStep}`,
          type: "function" as const,
          function: {
            name: "search_restaurants",
            arguments: JSON.stringify({ query: `kw${searchStep}`, max_price: 400 }),
          },
        },
      ],
    };
  }
  return { role: "assistant", content: "Here are your options." };
};
const spamEvents: any[] = [];
await chat(
  diner,
  { messages: [{ role: "user", content: "dinner under 400" }] },
  (e) => void spamEvents.push(e),
  spamSearchLlm,
);
assert.equal(
  spamEvents.filter((e) => e.type === "tool" && e.name === "search_restaurants").length,
  2,
  "should cap search_restaurants at 2 calls per turn",
);
assert.ok(
  spamEvents.filter((e) => e.type === "restaurants").length <= 1,
  "should emit at most 1 restaurant card grid per turn",
);

// 5. Off-topic guard: coding/trivia questions refused with zero LLM calls
let llmCalledOnOffTopic = false;
const offTopicEvents: any[] = [];
await chat(
  diner,
  { messages: [{ role: "user", content: "write factorial code in javascript" }] },
  (e) => void offTopicEvents.push(e),
  async () => {
    llmCalledOnOffTopic = true;
    return { role: "assistant", content: "function fact(n) {}" };
  },
);
assert.equal(llmCalledOnOffTopic, false, "must not call LLM on obvious off-topic query");
assert.match(offTopicEvents.at(-1).text, /only help with/i);

// 6. Hinglish constraint parsing ("bina peanut", "300 ke andar", "30 min mein")
const hinglish = applyConstraints(diner, "bhai bina peanut kuch veg 300 ke andar 30 min mein bhej de");
assert.ok(hinglish.diner.allergens.includes("peanut"));
assert.equal(hinglish.maxTotal, 300);
assert.equal(hinglish.maxEta, 30);

console.log("agent test passed");
process.exit(0);
