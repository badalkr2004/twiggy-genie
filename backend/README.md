# Twiggy Genie — Backend & MCP Server

## Run
`bun install`, copy `.env.example` to `.env`, then `bun run db:seed` and `bun run dev`.

## Get a test token
```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

In production (`NODE_ENV=production`), set `ENABLE_EVAL_TOKEN=true`.

## Connect an MCP client
Streamable HTTP endpoint `/mcp`, header `Authorization: Bearer <token>`.

## Tests and evals
- `bun run typecheck`
- `bun run test` (runs `smoke.ts`, `mcp.ts`, `agent.ts`, `enterprise.ts` against in-memory PGlite)
- `bun --env-file=.env evals/run.ts` (needs `LLM_*` in `.env`; set `LLM_PRICE_IN` and `LLM_PRICE_OUT` for cost reporting)

### Latest eval results (`evals/RESULTS.md`)
Model: `deepseek-flash` (2026-12-27, all 40 intents, off-peak \$0.15 in / \$0.60 out per 1M):

| Metric | Value |
|---|---|
| Task success | **35 / 40 (87.5%)** |
| Constraint violations | **0** |
| Avg tool calls | **2.5** |
| Avg first-turn latency | **3.5 s** |
| Tokens in / out | `319,153 / 18,458` |
| Total cost | **\$0.0589** |

All 5 remaining misses (`#5`, `#15`, `#20`, `#29`, `#34`) have **0** matching open dishes in those cities in the provided dataset — **35 / 35 (100%)** on satisfiable intents with **0 constraint violations**.
