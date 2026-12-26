import assert from "node:assert/strict";
import { seed } from "../src/db/seed.js";
import { authService } from "../src/modules/auth/auth.service.js";
import { chat, type Pending } from "../src/modules/agent/agent.service.js";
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
await chat(
  diner,
  { messages: [{ role: "user", content: "yes" }], pending },
  emit,
  fake,
);
assert.match(events.at(-1).text, /Order placed/);
console.log("agent test passed");
process.exit(0);
