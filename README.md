# Twiggy Genie

AI-native food ordering platform across 6 Indian cities featuring:
- **Twiggy Commerce API** (`backend/`): Express 5 + PostgreSQL (Drizzle ORM) — auth, profiles, restaurants, menus, ETA calculation, single-restaurant carts, order lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), live SSE order stream, and Razorpay payments (with mock fallback).
- **Remote MCP Server** (`/mcp`): Stateless Streamable HTTP with per-user bearer auth and **11 typed tools**.
- **Genie Web App** (`web/`): Next.js streaming chat with visible tool calls, live cart panel, voice ordering (Sarvam AI STT/TTS with browser fallback), Hinglish support, live weather & time-of-day suggestions, persistent rich chat history, Markdown tables/callouts, and one-click MCP client configs in **Profile**.

See [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md) for the full architecture and security model.

---

## Live Deployment

| Service | URL |
|---|---|
| **Genie Web App** | `https://twiggy-genie.badalkrdev.in` |
| **API Base** | `https://genie.badalkrdev.in/api` |
| **Health Check** | `https://genie.badalkrdev.in/health` |
| **Test Token** | `POST https://genie.badalkrdev.in/api/eval/token` |
| **MCP Server** | `https://genie.badalkrdev.in/mcp` *(Streamable HTTP, Bearer auth)* |

### Deployment Specs & Public Demo Rate Limits
- **Backend VPS:** 1 vCPU Core · 1 GB RAM · 20 GB NVMe SSD · 300 GB Bandwidth · 1 Dedicated IP (Node.js 22 + PM2 + Caddy Automatic HTTPS)
- **Database:** PostgreSQL (Supabase) · **Frontend:** Vercel (`web/`)
- **Rate Limits:**
  - `POST /api/chat` (uses hosted LLM key): **10 req/min** burst per user · **30 messages/24h** per user (`CHAT_DAILY_LIMIT`) · **3 messages/24h** global demo cap (`CHAT_GLOBAL_DAILY_LIMIT`)
  - `POST /api/voice/stt` / `tts`: **15 req/min** (STT) · **20 req/min** (TTS) per user
  - `POST /api/auth/*` & `POST /api/eval/token`: **30 req/min** per IP
  - `POST /mcp` (evaluator testing): **no global chat cap** — does not call the hosted LLM key

---

## Eval Results (M6)

Full automated report: [backend/evals/RESULTS.md](backend/evals/RESULTS.md)  
Model: `deepseek-flash` (DeepSeek V4.1-Flash off-peak: \$0.15 in / \$0.60 out per 1M tokens)  
Run: `2026-12-27T17:52:18.903Z` — all **40 sample intents** end to end against in-memory PGlite.

| Metric | Value |
|---|---|
| **Task success** | **34 / 40 (85.0%)** |
| **Constraint violations** | **0** |
| **Avg tool calls** | **2.4** |
| **Avg first-turn latency** | **3.4 s** |
| **Tokens in / out** | `335,881 / 19,403` |
| **Total cost** | **\$0.0620** |

5 of the 6 misses are **dataset availability gaps** — zero matching open dishes exist in those cities in the provided dataset, so Genie correctly refused to hallucinate unavailable items:
- `#5` (Pune): 0 open `biryani` dishes
- `#15` (Delhi), `#29` (Pune): 0 open `chicken biryani` dishes
- `#20` (Mumbai), `#34` (Hyderabad): 0 open dessert/sweet dishes ≤ ₹150

And `#35` was a single benign `no order preview` miss (zero violations). That means **34 / 35 (97.1%)** on satisfiable intents with **0 constraint violations**.

---

## Get a Test Token

```bash
curl -X POST https://genie.badalkrdev.in/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

*(For local dev, replace `https://genie.badalkrdev.in` with `http://localhost:3000`.)*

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
      "url": "https://genie.badalkrdev.in/mcp",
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
        "https://genie.badalkrdev.in/mcp",
        "--header",
        "Authorization: Bearer <YOUR_TOKEN>"
      ]
    }
  }
}
```
*(Add `--allow-http` only for plain `http://localhost:3000/mcp` local dev.)*

### MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
Choose **Streamable HTTP**, set URL to `https://genie.badalkrdev.in/mcp`, and add header `Authorization: Bearer <YOUR_TOKEN>`.

---

## Local Setup

### Backend
```bash
cd backend
bun install              # or: npm install
cp .env.example .env     # fill in DATABASE_URL + LLM_* below
bun run db:migrate       # applies Drizzle SQL migrations (or: npm run db:migrate)
bun run db:seed          # seeds 120 restaurants & 3,000 dishes once
bun run dev              # starts API + /mcp on http://localhost:3000
```

#### Backend Environment Variables (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `PORT` | No | `3000` | HTTP server port |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production` |
| `CORS_ORIGIN` | No | — | Allowed frontend origin (e.g. `http://localhost:3001` or `https://twiggy-genie.badalkrdev.in`) |
| `ENABLE_EVAL_TOKEN` | No | `true` in dev, `false` in prod | Must be `true` in production so `POST /api/eval/token` works |
| `EVAL_API_KEY` | No | — | Optional `x-eval-key` header lock for `/api/eval/token` (leave blank for automated grading) |
| `ENFORCE_OPEN_HOURS` | No | `false` | Set `true` to block orders strictly by IST `open_hours` |
| `TOKEN_TTL_DAYS` | No | `30` | Bearer token lifetime in days |
| `CHAT_DAILY_LIMIT` | No | `30` | Max `/api/chat` messages per user per 24h |
| `CHAT_GLOBAL_DAILY_LIMIT` | No | `3` | Max `/api/chat` messages across all visitors per 24h |
| `LLM_BASE_URL` | **Yes** *(for chat)* | — | OpenAI-compatible base URL (see table below) |
| `LLM_API_KEY` | **Yes** *(for chat)* | — | Your provider API key |
| `LLM_MODEL` | **Yes** *(for chat)* | — | Model name with tool-calling support |
| `LLM_FALLBACK_BASE_URL` / `_API_KEY` / `_MODEL` | No | — | Optional fallback provider used automatically on `429` / `5xx` |
| `LLM_PRICE_IN` / `LLM_PRICE_OUT` | No | — | Optional USD per 1M input/output tokens for eval cost reporting |
| `RAZORPAY_KEY_ID` / `_KEY_SECRET` / `_WEBHOOK_SECRET` | No | — | Leave blank for local mock payment mode |
| `SARVAM_API_KEY` | No | — | Optional Sarvam AI key for high-quality Indian English/Hinglish STT (`saaras:v3`) & TTS (`bulbul:v3`); falls back to browser voice if unset |
| `SARVAM_STT_MODEL` / `_TTS_MODEL` / `_TTS_SPEAKER` | No | `saaras:v3` / `bulbul:v3` / `priya` | Optional Sarvam voice model & speaker overrides |

#### Popular OpenAI-Compatible LLM Base URLs

| Provider | `LLM_BASE_URL` | Example `LLM_MODEL` |
|---|---|---|
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-flash` |
| **Groq** | `https://api.groq.com/openai/v1` | `openai/gpt-oss-120b` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |
| **Anthropic** *(OpenAI-compat endpoint)* | `https://api.anthropic.com/v1` | `claude-sonnet-4-20250514` |

### Frontend (`web/.env.local`)
```bash
cd web
bun install              # or: npm install
NEXT_PUBLIC_API_URL=http://localhost:3000 bun run dev
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | No | `http://localhost:3000` | Backend origin **without** trailing `/` or `/api` |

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
- **Scope & cost protection**: Zero-token off-topic guard blocks coding/trivia queries before calling the LLM; per-user burst/daily and global daily chat caps (`CHAT_DAILY_LIMIT`, `CHAT_GLOBAL_DAILY_LIMIT`) protect API spend without affecting `/mcp` or `/api/eval/token`.
- **Database migrations**: Separated cleanly (`bun run db:generate` → `bun run db:migrate` → `bun run db:seed`). CI/CD runs typecheck, tests, and `db:migrate` automatically on pushes to `main`.
