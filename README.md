# Balai — Agentic Meeting Hall

> **Band of Agents Hackathon** — communal-property decisions powered by autonomous agents

Balai is an agentic "meeting hall" where every stakeholder in a shared property (condo/strata/HOA) is represented by an autonomous AI agent. A neutral orchestrator — the **Penghulu** — drives fair, transparent decisions using **gotong-royong** (communal collaboration).

Deployed as a single Next.js app on Vercel — no separate backend.

## Why Tick-Based?

Vercel Functions are stateless and time-limited. The orchestrator is an **event-driven state machine** where each "tick" is one function invocation: read state from KV → decide next action → call at most one LLM → write events to KV pub/sub + Postgres audit → return. Rooms progress one tick at a time, driven by a cron heartbeat and self-rescheduling via `waitUntil`. The SSE stream subscribes to the room's KV channel and forwards events to the browser. This is the only architecture that fits Vercel cleanly without fighting its constraints.

## Quick Start

```bash
# 1. Clone & install
git clone https://github.com/your-org/balai.git && cd balai
pnpm install

# 2. Link to Vercel and pull env vars
vercel link
vercel env pull

# 3. Add KV (Upstash Redis) and Postgres (Neon) integrations
#    from the Vercel dashboard — both auto-inject their env vars.

# 4. Set your API key in .env.local
echo "ANTHROPIC_API_KEY=sk-ant-..." >> .env.local

# 5. Run database migrations
pnpm db:push

# 6. Run locally
pnpm dev
# Open http://localhost:3000 → click "Start Scenario"

# 7. Deploy
vercel deploy

# 8. Run tests
pnpm test
```

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Browser                                                │
│  ┌────────────────────────────────────────────────────┐  │
│  │  React UI (EventSource SSE)                       │  │
│  │  Chat stream │ Cost-split table │ Approval gate   │  │
│  └────────────────────────────────────────────────────┘  │
└────────┬──────────────────────────────────┬──────────────┘
         │ SSE events                       │ POST /approve
         ▼                                  ▼
┌─────────────────────────────────────────────────────────┐
│  Vercel Functions                                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐  │
│  │ /stream  │  │ /tick    │  │ /start   │  │ /cron  │  │
│  │ (Edge)   │  │ (Node)   │  │ (Node)   │  │ (Node) │  │
│  │ SSE      │  │ 1 LLM   │  │ seed     │  │ nudge  │  │
│  │ 300s max │  │ call/tick│  │ room     │  │ rooms  │  │
│  └──────────┘  └──────────┘  └──────────┘  └────────┘  │
└────────┬──────────────────────────────────┬──────────────┘
         │                                  │
    ┌────▼────┐                     ┌───────▼───────┐
    │ Upstash │                     │ Neon Postgres  │
    │ Redis   │                     │                │
    │ (KV)    │                     │ audit_events   │
    │ state,  │                     │ approvals      │
    │ events, │                     │ rooms          │
    │ pub/sub │                     └────────────────┘
    └─────────┘
```

```
/app
  /(ui)/page.tsx                          — Room UI (EventSource client)
  /(ui)/audit/[roomId]/page.tsx           — Audit viewer
  /api/scenarios/[name]/start/route.ts    — POST: create room, seed, kick tick
  /api/rooms/[roomId]/stream/route.ts     — GET: SSE stream (Edge, 300s)
  /api/rooms/[roomId]/tick/route.ts       — POST: one orchestrator turn (Node, 60s)
  /api/approvals/[id]/route.ts            — POST: resolve approval gate
  /api/audit/[roomId]/route.ts            — GET: paginated audit log
  /api/cron/heartbeat/route.ts            — GET: cron heartbeat (1-min)
/lib
  /agents/*.ts          — system prompts per role
  /orchestrator/*.ts    — state machine: nextTick(state) → state, actions
  /allocation/split.ts  — deterministic cost split (tested)
  /audit/chain.ts       — SHA-256 hash chain + verify
  /transport/kv.ts      — Upstash Redis wrapper
  /transport/local.ts   — in-memory transport for tests
  /transport/band.ts    — Band HTTP API stub (TODO)
  /llm/client.ts        — Anthropic SDK wrapper (one-shot)
  /db/schema.ts         — Drizzle schema
  /scenarios/broken-lift.ts — demo scenario data
/tests
  /allocation.test.ts   — 8 tests
  /audit.test.ts        — 7 tests
  /state-machine.test.ts — 10 tests
```

## Demo Scenario: Emergency Lift Repair

1. **OpsAgent** reports: "Lift #2 is down — safety risk — needs emergency repair"
2. **Penghulu** opens the Balai room, invites all agents
3. Two **ContractorAgents** present quotes:
   - LiftCo Express: RM 18,000 / 3-day / 6-month warranty
   - RapidLift Solutions: RM 21,000 / 2-day / 12-month warranty
4. **CommitteeAgent** evaluates per policy → recommends cheapest meeting safety
5. **Penghulu** computes fair cost split by share-unit %:

   | Resident | Share | Amount | Cap | Status |
   |----------|-------|--------|-----|--------|
   | Resident A | 30% | RM 5,400 | RM 6,000 | Within cap |
   | Resident B | 25% | RM 4,500 | RM 5,000 | Within cap |
   | Resident C | 25% | RM 4,500 | RM 4,000 | **Exceeds cap** |
   | Resident D | 20% | RM 3,600 | RM 3,000 | **Exceeds cap** |

6. Residents A & B auto-consent; C & D trigger **human approval gates**
7. On human approval → decision finalized, vendor booked, audit sealed

## State Machine Phases

Each tick handles exactly ONE phase. The contractor/resident index is tracked in state.

| Phase | Tick Action | LLM? |
|-------|-------------|------|
| `opening` | Penghulu welcome message | No |
| `issue_report` | OpsAgent reports via LLM | Yes (1 call) |
| `quotes` | One contractor per tick | Yes (1 call) |
| `committee_eval` | CommitteeAgent evaluates | Yes (1 call) |
| `cost_split` | Compute fair split (pure code) | No |
| `resident_consent` | One resident per tick | Yes (1 call) |
| `approval_gate` | Pause, wait for human | No |
| `finalize` | Announce decision, seal audit | No |

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | — | Claude API key |
| `KV_REST_API_URL` | Yes | — | Upstash Redis (auto-injected by Vercel) |
| `KV_REST_API_TOKEN` | Yes | — | Upstash Redis (auto-injected by Vercel) |
| `POSTGRES_URL` | Yes | — | Neon Postgres (auto-injected by Vercel) |
| `TRANSPORT` | No | `local` | `local` or `band` |
| `CRON_SECRET` | No | — | Verify cron header |
| `BALAI_ORCHESTRATOR_MODEL` | No | `claude-sonnet-4-5-20250514` | Penghulu model |
| `BALAI_WORKER_MODEL` | No | `claude-haiku-4-5-20251001` | Worker agent model |

## Transport Abstraction

`TRANSPORT=local` (default) uses Upstash Redis for state and pub/sub — this is what runs on Vercel.

`TRANSPORT=band` is a stub that would call Band's HTTP API. Band currently only offers a Python SDK (`band-sdk` on PyPI, `thenvoi` namespace). See [NOTES.md](NOTES.md) for details.

## Tests

```bash
pnpm test
# 25 tests: allocation (8) + audit (7) + state-machine (10)
```

## Key Design Principles

- **gotong-royong**: Agents collaborate; the system is inherently communal
- **penghulu**: A trusted neutral arbiter — never takes sides, never auto-approves
- **Deterministic where it matters**: Cost math is pure code, not LLM; audit is hash-chained
- **Human-in-the-loop**: No resident's money is spent beyond their mandate without real human consent
- **Transparent**: Every action is logged, every hash is verifiable
- **One tick, one LLM call**: No loops or multi-call invocations — fits Vercel cleanly
