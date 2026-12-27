# Architecture

Twiggy Genie is an enterprise-ready AI food-ordering backend, **MCP server**, and **web application** running as a single deployable Express 5 + TypeScript service (Bun runtime, PostgreSQL/Supabase via Drizzle ORM, PGlite in-memory DB for tests and evals).

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        WEB["Web SPA (/public)\nGenie Chat · Explore · Orders · Ops · Profile"]
        MCP_EXT["External MCP Clients\n(/mcp Streamable HTTP)"]
        REST["REST API Consumers\n(/api/*)"]
    end

    subgraph Core["Express 5 Platform"]
        SEC["Security Headers · CORS · Rate Limit · Request ID"]
        AGENT["Genie Agent\n(LLM Failover + Persistent Threads)"]
        MCP["MCP Server (11 Tools)\n(Stateless per-request)"]
        SVC["Domain Services\nAuth · Catalog · Cart · Orders · Payments · Admin"]
        GUARD["Deterministic Guardrails\n(Diet · Allergen · City · Open Hours · High-Value)"]
    end

    PG[("PostgreSQL / Supabase\n(PGlite for tests/evals)")]
    RZP["Razorpay API\n(Live/Test + Mock Fallback)"]
    LLM["OpenAI-Compatible LLMs\n(Primary + Fallback)"]

    WEB & REST --> SEC
    MCP_EXT --> MCP
    SEC --> AGENT & SVC
    AGENT --> MCP
    AGENT --> LLM
    MCP --> SVC
    SVC --> GUARD
    SVC --> PG
    SVC --> RZP
```

## Module Layout

All modules follow `routes → controller → service → repository` under `backend/src/`:

| Module | Responsibility |
|---|---|
| `modules/auth` | Signup/login (`bcryptjs`), expiring/revocable SHA-256 bearer tokens, active sessions (`logout`, `logout-all`), gated `/api/eval/token`, multi-address CRUD, user audit log |
| `modules/catalog` | Dish search (wildcard cuisine match), restaurant discovery with safe dish counts, `?include_blocked=true` safety explanations, ETA calculation, IST `open_hours` parser (`Asia/Kolkata`, overnight supported), live weather + time-of-day context (`GET /api/suggestions/context` via Open-Meteo with 15-min cache) |
| `modules/voice` | Optional Sarvam AI voice assistant (`GET /api/voice/config`, `POST /api/voice/stt` Saaras, `POST /api/voice/tts` Bulbul) with rate limiting and automatic browser Web Speech API fallback |
| `modules/cart` | Single-restaurant cart enforcement, itemized bill breakdown (subtotal, delivery fee, platform fee, 5% GST, grand total), clear cart |
| `modules/orders` | Confirmation preview, atomic order placement, order history, 1-click reorder with guardrail re-check, atomic cancellation, live SSE status stream (`/api/orders/:id/stream`) |
| `modules/payments` | Razorpay order creation (live API or deterministic mock fallback), constant-time HMAC-SHA256 verification, webhook handler, automatic `REFUNDED` transition on cancel |
| `modules/agent` | Genie orchestrator over `InMemoryTransport` MCP client, hybrid constraint tightening, server-side high-value double confirmation, LLM retry/failover, persistent `conversations` & `conversation_messages` |
| `modules/admin` | Ops overview KPIs (`users`, `restaurants`, `orders`, `gmv`, `paidRevenue`, `refundedPayments`, `guardrailBlocks`, `conversations`), recent payments/audit stream, eval results reader |
| `guardrails` | Composable rules (`diet.ts`, `allergen.ts`), `explainSafety()`, and `assertOrderable()` |
| `mcp` | Stateless Streamable HTTP server exposing **11 tools**: `search_restaurants`, `get_menu`, `explain_dish_safety`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `list_orders`, `reorder`, `cancel_order` |

## Safety & Security Model

- **Defense-in-depth guardrails:** Diet, allergen, city, and open-status rules run at search, menu, add-to-cart, preview, reorder, and place-order.
- **Prompt-injection defense:** Restaurant `description` fields are deliberately never stored in the database (`src/db/seed.ts`).
- **Server-side confirmation gate:**
  - `place_order` is withheld from the Genie LLM entirely; code executes it only after an explicit plain `"yes"`.
  - Confirmation IDs expire after 5 minutes, bind to a SHA-256 fingerprint of `[items, diet, sorted allergens, city]`, and are consumed atomically inside the order-creation transaction.
  - Above ₹2,000, step-up state (`asked_twice_at`) is stored **server-side** in `confirmations` — clients cannot bypass the second confirmation prompt.
- **Tighten-only chat constraints:** Chat limits (e.g., `"no peanuts"`, `"under ₹400"`, `"within 30 min"`) can only tighten the user's profile, never relax it.
- **HTTP & auth hardening:** Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), `x-request-id`, configurable CORS, sliding-window rate limits on auth & chat, and `/api/eval/token` disabled in production unless `ENABLE_EVAL_TOKEN=true`.
- **Audit trail:** Security events, guardrail blocks, confirmations, payments, refunds, and order lifecycle events are recorded in `audit_events`.

## Database & Migrations

Drizzle ORM schema in `src/db/schema.ts` with migrations under `drizzle/`:
- `0000` — core commerce tables (`users`, `profiles`, `tokens`, `restaurants`, `dishes`, `cart_items`, `confirmations`, `orders`, `order_items`)
- `0001` — `tokens` expiry/revocation, `confirmations.asked_twice_at`, `addresses`, `audit_events`
- `0002` — `payments`, `conversations`, `conversation_messages`
- `0003` — performance indexes (`restaurants_city_open_idx`, `dishes_restaurant_idx`, `audit_user_created_idx`)

Running `bun run db:seed` runs all migrations automatically before idempotently seeding 120 restaurants and 3,000 dishes.

## Extending

- **MCP Tool:** Add one file in `src/mcp/tools/`, register it in `src/mcp/tools/index.ts`.
- **Guardrail:** Add one rule in `src/guardrails/rules/`, register it in `src/guardrails/index.ts`.
- **LLM Provider:** Set `LLM_*` (and optional `LLM_FALLBACK_*`) environment variables (OpenAI-compatible).
- **Razorpay Mode:** Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (leave blank for local mock mode).

## Verification & CI

- `bun run typecheck` — strict TypeScript check (`tsc --noEmit`)
- `bun run test` — runs `smoke.ts`, `mcp.ts`, `agent.ts`, and `enterprise.ts` against in-memory PGlite
- GitHub Actions workflow in `.github/workflows/ci.yml` runs install, typecheck, and tests on every push and PR.

## Scaling Roadmap (Prototype → Production)

1. **Multi-instance API & State**
   - Move in-memory rate limiting (`rate-limit.ts`), weather cache (`context.ts`), and SSE order streams (`/api/orders/:id/stream`) to **Redis** (sliding-window rate limits + Pub/Sub fan-out).
   - Run stateless API replicas behind a load balancer (`/mcp` is already stateless per request, so it scales horizontally out of the box).

2. **Database & Search Performance**
   - Add connection pooling (PgBouncer / managed pooler) and read replicas for high-traffic menu/catalog reads.
   - Replace SQL `ILIKE` search with **PostgreSQL `pg_trgm` / Full-Text Search** or **Typesense / Meilisearch** for fuzzy typos, Hinglish transliteration, and **PostGIS** geo-radius ETA filtering.

3. **Security & Observability**
   - Enforce explicit RBAC (`role: "user" | "ops_admin"`) middleware on `/api/admin/*`.
   - Keep `/api/eval/token` disabled in public production (or gated behind `EVAL_API_KEY`).
   - Use a secret manager + structured OpenTelemetry tracing (per-tool latency, token spend, guardrail block rates).

4. **System-1 / System-2 Agent Architecture & Better Models**
   - **System-1 fast triage (<50ms):** Replace the zero-token off-topic regex with a tiny, fast System-1 thinking/classifier model (e.g. a small intent/safety router like Jev, DistilBERT/DeBERTa, or Llama-Guard) to classify requests into *on-topic / off-topic / prompt-injection / simple / complex* before waking up the main LLM.
   - **System-2 model routing:** Send simple searches & cart edits to a fast, low-cost model (`deepseek-flash`, `gemini-2.5-flash`); escalate only complex multi-constraint or ambiguous turns to a stronger reasoning model (`deepseek-v4-pro`, `claude-sonnet`, `gpt-5`).
   - **Preference memory & personalization:** Add past-order summaries / preference embeddings (*"your usual from Meghana's?"*) while keeping deterministic code guardrails as the final authority.
   - **Continuous evals in CI:** Run the 40-intent eval suite on every prompt/model change to catch accuracy or cost regressions automatically.

5. **Real-Time Voice Agent Upgrade**
   - **Current prototype:** Tap-to-talk `MediaRecorder` → Sarvam Saaras STT → `/api/chat` → Sarvam Bulbul TTS (great for push-to-talk, zero extra infrastructure).
   - **Production upgrade:** Move to **LiveKit Agents** (WebRTC) or **Gemini Live / OpenAI Realtime API** for true full-duplex streaming voice:
     - **Neural VAD + barge-in:** Users can interrupt naturally mid-sentence without waiting for playback to finish.
     - **Streaming STT → LLM → TTS:** Indic/Hinglish-tuned streaming pipelines (e.g. Sarvam Saaras + Bulbul WebSocket, Cartesia Sonic, or ElevenLabs Flash) cut end-to-end voice latency to sub-second.
     - **Zero guardrail duplication:** The voice agent connects straight to the existing `/mcp` server, so all diet, allergen, and confirmation rules remain enforced identically across voice, chat, and external AI clients.

## Known Limits

- Rate limiting is in-memory (swap backing store for Redis for multi-instance deployments).
- `/api/admin/*` currently requires authentication but not yet an explicit `ops_admin` role check.
- Location uses city-centre coordinates when geocoding is not configured.
- Hard `open_hours` blocking is opt-in via `ENFORCE_OPEN_HOURS=true` (`isOpenNow` is always returned in API responses).
