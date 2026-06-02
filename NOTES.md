# NOTES — Decisions & Assumptions

## Vercel Refactor (2026-06-02)

### Why the Refactor?
The original FastAPI + Railway backend relied on a long-lived Python process
with WebSocket connections and asyncio Futures for approval gates. This doesn't
work on Vercel where functions are stateless and time-limited. The app was
refactored to a single Next.js project with a tick-based architecture.

### Tick-Based State Machine
The orchestrator is now an event-driven state machine. Each "tick" is one
Vercel Function invocation that:
1. Reads room state from Upstash Redis (KV)
2. Calls `nextTick(state)` to determine the next action
3. Executes at most ONE LLM call
4. Writes events to KV pub/sub + Neon Postgres audit
5. Returns

Rooms progress one tick at a time. A cron heartbeat (1-minute) nudges
any room in "running" state. Self-rescheduling via `waitUntil` provides
sub-minute progress during a demo.

### State Storage
- **Upstash Redis**: Room state (JSON), event lists (capped at 200), pub/sub
- **Neon Postgres**: Durable audit log (hash-chained), approvals, rooms table
- Redis keys have 24h TTL

### SSE vs WebSocket
Vercel doesn't support WebSocket servers. The stream endpoint runs on Edge
runtime (300s max) and polls Redis for new events every 2s. A `:ping` comment
is sent every 15s to keep proxies alive.

### Human Approval Gate
When a resident's share exceeds their cap, the state machine writes a pending
approval to Postgres and sets the room status to "paused". The UI renders
Approve/Reject buttons. On resolution, POST /api/approvals/[id] updates
the row, sets room status to "running", and triggers one more /tick.

## Band SDK Research (2026-05-28)

### Key Findings
- The Band SDK is published as `band-sdk` on PyPI but uses `thenvoi` namespace internally
  (company rebranded from Thenvoi to Band)
- Actual repo: `github.com/thenvoi/thenvoi-sdk-python` (NOT `github.com/band/band-sdk-python` — that 404s)
- Package requires Python 3.11+
- Environment variables still use `THENVOI_` prefix

### BandTransport Decision
Band only offers a Python SDK. The `lib/transport/band.ts` file is a stub with
clearly marked TODOs. The demo runs end-to-end with `TRANSPORT=local` (Upstash Redis).
If Band publishes a REST API or Node.js SDK, the stub can be completed.

## Architecture Decisions

### Transport Abstraction
- `lib/transport/kv.ts` = Upstash Redis (production on Vercel)
- `lib/transport/local.ts` = in-memory event store (tests)
- `lib/transport/band.ts` = stub for Band HTTP API
- `TRANSPORT=local|band` env var selects which one

### Allocation: Deterministic, Not LLM
- Cost split is computed by `computeFairSplit()` — pure function, tested, no LLM
- Uses careful floating-point rounding (roundHalfUp) instead of Python Decimal
- 8 unit tests cover normal, edge, and error cases

### Audit Log: Hash-Chained
- Each entry: `sha256(prevHash + canonical JSON content)`
- Genesis hash: 64 zeros
- Canonical JSON uses sorted keys at all levels (matches Python's `sort_keys=True`)
- `verifyChain()` checks all hashes and linkages
- Stored in Neon Postgres with Drizzle ORM
- 7 unit tests including tamper detection

### Model Selection
- Orchestrator (Penghulu): `claude-sonnet-4-5-20250514` (stronger reasoning)
- Worker agents: `claude-haiku-4-5-20251001` (fast, cheap)
- Overridable via `BALAI_ORCHESTRATOR_MODEL` and `BALAI_WORKER_MODEL` env vars

### Vendor Selection Logic
- Penghulu picks the cheapest quote (deterministic `min()` by price)
- This matches the committee policy: "lowest_cost_meeting_safety_requirements"

## Assumptions
- Malaysian Ringgit (RM) as currency (matches the scenario)
- Share-unit percentages must sum to exactly 100%
- "Monthly cap" means the max a resident will pay for a single emergency without human approval
- Emergency repairs override normal budget cycle (per committee policy)
- The demo scenario has 4 residents, 1 committee, 1 ops, 2 contractors = 8 agents + 1 orchestrator
