# Architecture
    Web chat ── Genie agent ──┐
    MCP clients ── /mcp ──────┼── services ── repositories ── Postgres
    REST /api ── controllers ─┘       └── guardrails

One deployable Express service. Modules follow routes, controller, service, repository.

## Why the confirmation id lives in code
A model can be talked into anything. `place_order` needs an unused, unexpired id tied to a fingerprint of the cart, diet and allergens, consumed in the same transaction that creates the order. In Genie the model does not get `place_order` at all; code calls it after a plain "yes".

## Ask or act
Ask one question only when a wrong guess would change what is ordered. Otherwise act and show the preview.

## Safety
- Diet and allergen rules run at search, add, preview and place.
- Limits stated in chat can only tighten the profile.
- Restaurant descriptions are never stored, so injected text cannot reach a model.

## Extending
- Tool: one file in `src/mcp/tools`, registered in `index.ts`.
- Guardrail: one file in `src/guardrails/rules`, added to the list.
- Model: change the `LLM_*` variables (OpenAI-compatible).

## Known limits
`open_hours` is not enforced, login has no rate limit, the limit parser handles simple English only, and location is the city centre.
