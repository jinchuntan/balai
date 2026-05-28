# NOTES — Decisions & Assumptions

## Band SDK Research (2026-05-28)

### Key Findings
- The Band SDK is published as `band-sdk` on PyPI but uses `thenvoi` namespace internally
  (company rebranded from Thenvoi to Band)
- Actual repo: `github.com/thenvoi/thenvoi-sdk-python` (NOT `github.com/band/band-sdk-python` — that 404s)
- Package requires Python 3.11+
- Environment variables still use `THENVOI_` prefix

### API Surface
- `Agent.create(adapter, agent_id, api_key, ws_url, rest_url)` — factory
- `await agent.run()` — connects WebSocket, enters event loop (blocking)
- Messages are sent via LLM tool calls (`thenvoi_send_message`), NOT direct Python methods
- Receiving is event-driven via WebSocket (Phoenix Channels protocol)
- `@AgentName` syntax for mentions in chat content
- Adapters: `AnthropicAdapter`, `ClaudeSDKAdapter`, and many others

### BandTransport Decision
The real Band SDK's message model (LLM tool calls for send, WebSocket events for receive)
is fundamentally different from our RoomTransport contract (direct async send/receive).
`BandTransport` is implemented as a **stub** with detailed TODOs showing exactly how to wire
the real SDK. The stub falls back to local dispatch so the code path works.

To wire up real Band:
1. `pip install "band-sdk[claude-sdk]"`
2. Register agents on the Band dashboard, get `agent_id` + `api_key` per agent
3. Set env vars: `THENVOI_REST_URL`, `THENVOI_WS_URL`, per-agent credentials
4. Replace stub methods in `src/balai/transports/band.py` with real SDK calls

## Architecture Decisions

### Transport Abstraction
- `RoomTransport` is the single interface — all agent-to-agent communication goes through it
- `LocalTransport` = in-process event bus, zero external deps
- `BandTransport` = stub wrapping real SDK patterns
- `TRANSPORT=local|band` env var selects which one
- The full demo runs end-to-end with `TRANSPORT=local` and no Band account

### Allocation: Deterministic, Not LLM
- Cost split is computed by `compute_fair_split()` — pure function, tested, no LLM
- Uses `Decimal` for exact arithmetic, `ROUND_HALF_UP` rounding
- 8 unit tests cover normal, edge, and error cases

### Audit Log: Hash-Chained JSONL
- Each entry: `sha256(prev_hash + canonical JSON content)`
- Genesis hash: 64 zeros
- Append-only file, one JSON object per line
- `verify_chain()` checks all hashes and linkages
- 7 unit tests including tamper detection and persistence

### Human Approval Gate
- CLI mode: `input()` prompt (blocking, real human decision)
- Web mode: SSE event → UI button → POST /api/approve → asyncio.Future resolves
- The flow genuinely blocks — finalization cannot proceed without human action

### Agent Prompts
- Each agent's system prompt is in its own `.txt` file under `agents/prompts/`
- Templates use Python format strings for injection of scenario data
- Easy to tune live without touching business logic

### Model Selection
- Orchestrator (Penghulu): `claude-sonnet-4-5-20250514` (stronger reasoning)
- Worker agents: `claude-haiku-4-5-20251001` (fast, cheap)
- Overridable via `BALAI_ORCHESTRATOR_MODEL` and `BALAI_WORKER_MODEL` env vars

### Vendor Selection Logic
- Penghulu picks the cheapest quote (deterministic `min()` by price)
- This matches the committee policy: "lowest_cost_meeting_safety_requirements"
- Could be made more sophisticated (weighted scoring) but keeping it simple for the demo

## Assumptions
- Malaysian Ringgit (RM) as currency (matches the scenario)
- Share-unit percentages must sum to exactly 100%
- "Monthly cap" means the max a resident will pay for a single emergency without human approval
- Emergency repairs override normal budget cycle (per committee policy)
- The demo scenario has 4 residents, 1 committee, 1 ops, 2 contractors = 8 agents + 1 orchestrator
