# Twiggy Genie

AI-native food ordering platform across 6 Indian cities featuring:
- **Twiggy Commerce API** (`backend/`): Express 5 + PostgreSQL (Drizzle ORM) — auth, profiles, restaurants, menus, ETA calculation, single-restaurant carts, order lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), live SSE order stream, and Razorpay payments (with mock fallback).
- **Remote MCP Server** (`/mcp`): Stateless Streamable HTTP with per-user bearer auth and **11 typed tools**.
- **Genie Web App** (`web/`): Next.js streaming chat with visible tool calls, live cart panel, voice ordering, persistent rich chat history, and one-click MCP client configs in **Profile**.

See [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md) for the full architecture and security model.

---

## Eval Results (M6)

Full automated report: [backend/evals/RESULTS.md](backend/evals/RESULTS.md)  
Model: `deepseek-flash` (DeepSeek V4.1-Flash off-peak: \$0.15 in / \$0.60 out per 1M tokens)  
Run: `2026-12-27T11:11:04.447Z` — all **40 sample intents** end to end against in-memory PGlite.

| Metric | Value |
|---|---|
| **Task success** | **35 / 40 (87.5%)** |
| **Constraint violations** | **0** |
| **Avg tool calls** | **2.5** |
| **Avg first-turn latency** | **3.5 s** |
| **Tokens in / out** | `319,153 / 18,458` |
| **Total cost** | **\$0.0589** |

All 5 remaining misses were **dataset availability gaps** — zero matching open dishes exist in those cities in the provided dataset, so Genie correctly refused to hallucinate unavailable items:
- `#5` (Pune): 0 open `biryani` dishes
- `#15` (Delhi), `#29` (Pune): 0 open `chicken biryani` dishes
- `#20` (Mumbai), `#34` (Hyderabad): 0 open dessert/sweet dishes ≤ ₹150

That means **35 / 35 (100%)** on satisfiable intents with **0 constraint violations**.

Additional manual MCP check via Claude Desktop (single account): [results/Twiggy eval report 2.md](results/Twiggy%20eval%20report%202.md) (16/40 Pass, 0 Fail, 0 Blocked).

---

## Get a Test Token

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Returns:
```json
{ "token": "<YOUR_TOKEN>" }
```

> In production (`NODE_ENV=production`), set `ENABLE_EVAL_TOKEN=true` to enable this endpoint (leave `EVAL_API_KEY` unset for automated evaluation).

---

## Connect an MCP Client

- **Endpoint:** `POST /mcp` (Streamable HTTP)
- **Header:** `Authorization: Bearer <YOUR_TOKEN>`
- **Tools (11):** `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`, `list_orders`, `reorder`, `explain_dish_safety`

Logged-in users can also grab one-click deep links (**Cursor**, **VS Code**) and OS-aware copyable configs (**Claude Desktop**, **Codex**, **cURL**) directly inside **Profile → Connected apps and devices**.

### Cursor (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "twiggy": {
      "url": "http://localhost:3000/mcp",
      "headers": { "Authorization": "Bearer <YOUR_TOKEN>" }
    }
  }
}
```

### Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "twiggy": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "http://localhost:3000/mcp",
        "--allow-http",
        "--header",
        "Authorization: Bearer <YOUR_TOKEN>"
      ]
    }
  }
}
```
*(Omit `--allow-http` for `https://` deployments.)*

### MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
Choose **Streamable HTTP**, set URL to `http://localhost:3000/mcp`, and add header `Authorization: Bearer <YOUR_TOKEN>`.

---

## Local Setup

### Backend
```bash
cd backend
bun install
cp .env.example .env   # set DATABASE_URL and your own LLM_BASE_URL / LLM_API_KEY / LLM_MODEL
bun run db:seed        # applies Drizzle migrations + seeds 120 restaurants & 3,000 dishes
bun run dev
```

### Frontend
```bash
cd web
bun install
NEXT_PUBLIC_API_URL=http://localhost:3000 bun run dev
```

### Tests & Evals
```bash
cd backend
bun run typecheck      # tsc --noEmit
bun run test           # smoke, mcp, agent, enterprise (in-memory PGlite)
bun --env-file=.env evals/run.ts
```

Optional eval pricing env vars in `backend/.env`:
```env
LLM_PRICE_IN=0.15
LLM_PRICE_OUT=0.60
```

---

## Safety & Guardrails
- **Deterministic guardrails in code** (`backend/src/guardrails/`): diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, city isolation, and closed-restaurant rules enforced at search, menu, add-to-cart, preview, reorder, and place-order.
- **Confirmation gate in code**: `place_order` is withheld from the Genie LLM. Confirmation IDs expire in 5 minutes, bind to a SHA-256 fingerprint of cart + profile, and orders above **₹2,000** require server-side double confirmation (`asked_twice_at`).
- **Prompt-injection defense**: Restaurant `description` fields are stripped at seed time and never stored in Postgres.
