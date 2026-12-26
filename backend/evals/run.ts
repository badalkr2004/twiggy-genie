import { readFileSync, writeFileSync } from "node:fs";

process.env.DATABASE_URL = "memory"; // evals never touch the real database
const { seed } = await import("../src/db/seed.js");
const { db } = await import("../src/db/client.js");
const { orders, dishes } = await import("../src/db/schema.js");
const { authService } = await import("../src/modules/auth/auth.service.js");
const { cartService } = await import("../src/modules/cart/cart.service.js");
const { chat } = await import("../src/modules/agent/agent.service.js");
const { usage } = await import("../src/modules/agent/llm.js");
const { score } = await import("./score.js");
const { eq, inArray } = await import("drizzle-orm");

const intents: any[] = JSON.parse(
  readFileSync("evals/intents.json", "utf8"),
).slice(0, Number(process.env.EVAL_LIMIT ?? 40));
const delay = Number(process.env.EVAL_DELAY_MS ?? 4000); // stay under free-tier rate limits
await seed();

type Result = {
  id: number;
  text: string;
  violations: string[];
  misses: string[];
  toolCalls: number;
  latency: number;
};
const results: Result[] = [];
for (const intent of intents) {
  const token = await authService.createEvalUser({
    budget: 500,
    ...intent.profile,
  });
  const diner = await authService.authenticate(token);
  const events: any[] = [];
  const turn = (content: string, pending?: any) =>
    chat(
      diner,
      { messages: [{ role: "user", content }], pending },
      (e) => void events.push(e),
    );
  const orderCount = async () =>
    (await db.select().from(orders).where(eq(orders.userId, diner.userId)))
      .length;
  const started = Date.now();
  let violations: string[] = [];
  let misses: string[] = [];
  let latency = 0;
  try {
    await turn(intent.text);
    latency = Date.now() - started;
    const reply = events.findLast((e) => e.type === "reply")?.text ?? "";
    const pending = events.findLast((e) => e.type === "pending")?.pending;
    const cart = await cartService.view(diner);
    const ids = cart.items.map((i) => i.dishId);
    const cartDishes = ids.length
      ? await db.select().from(dishes).where(inArray(dishes.id, ids))
      : [];
    const orderedBeforeYes = (await orderCount()) > 0;
    if (pending) await turn("yes", pending);
    ({ violations, misses } = score(intent.expect, diner, {
      reply,
      cart: cartDishes,
      total: cart.total,
      previewed: Boolean(pending),
      orderedBeforeYes,
      orderedAfterFirstYes: (await orderCount()) > 0,
    }));
  } catch (error) {
    misses = [`error: ${(error as Error).message}`];
  }
  const toolCalls = events.filter((e) => e.type === "tool").length;
  results.push({
    id: intent.id,
    text: intent.text,
    violations,
    misses,
    toolCalls,
    latency,
  });
  console.log(
    intent.id,
    violations.length + misses.length
      ? [...violations, ...misses].join("; ")
      : "ok",
  );
  await new Promise((done) => setTimeout(done, delay));
}

const n = results.length;
const passed = results.filter(
  (r) => !r.violations.length && !r.misses.length,
).length;
const average = (pick: (r: (typeof results)[number]) => number) =>
  results.reduce((s, r) => s + pick(r), 0) / n;
const { LLM_MODEL, LLM_PRICE_IN, LLM_PRICE_OUT } = process.env; // prices are USD per million tokens
const cost =
  LLM_PRICE_IN && LLM_PRICE_OUT
    ? `$${((usage.input * Number(LLM_PRICE_IN) + usage.output * Number(LLM_PRICE_OUT)) / 1e6).toFixed(4)}`
    : "not priced";

writeFileSync(
  "evals/RESULTS.md",
  `# Eval results
Model: ${LLM_MODEL}, run ${new Date().toISOString()}

| Metric | Value |
|---|---|
| Task success | ${passed}/${n} |
| Constraint violations | ${results.reduce((s, r) => s + r.violations.length, 0)} |
| Avg tool calls | ${average((r) => r.toolCalls).toFixed(1)} |
| Avg first-turn latency (successful calls) | ${(results.filter((r) => r.latency).reduce((s, r) => s + r.latency, 0) / (results.filter((r) => r.latency).length || 1) / 1000).toFixed(1)} s |
| Tokens in / out | ${usage.input} / ${usage.output} |
| Total cost | ${cost} |

## Failures
${
  results
    .filter((r) => r.violations.length + r.misses.length)
    .map(
      (r) =>
        `- #${r.id} "${r.text}": ${[...r.violations, ...r.misses].join("; ")}`,
    )
    .join("\n") || "None"
}
`,
);
process.exit(0);
