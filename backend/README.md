# Twiggy Genie

## Run
`npm i`, copy `.env.example` to `.env`, then `npm run db:seed` and `npm run dev`.

## Get a test token
    curl -X POST http://localhost:3000/api/eval/token -H 'content-type: application/json' \
      -d '{"diet":"veg","allergens":[],"city":"Pune","budget":500}'

## Connect an MCP client
Streamable HTTP endpoint `/mcp`, header `Authorization: Bearer <token>`.

## Tests and evals
`npm run typecheck`, `npm test` (Mac/Linux syntax), `npm run eval` (needs `LLM_*` in `.env`).
Results are written to `evals/RESULTS.md`. Scoring is rule-based on database state; for "refuse or alternative" intents it checks safety only, not reply quality.
