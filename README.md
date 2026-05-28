# Balai — Agentic Meeting Hall

> **Band of Agents Hackathon** — communal-property decisions powered by autonomous agents

Balai is an agentic "meeting hall" where every stakeholder in a shared property (condo/strata/HOA) is represented by an autonomous AI agent. A neutral orchestrator — the **Penghulu** — drives fair, transparent decisions using **gotong-royong** (communal collaboration).

## Quick Start (< 60 seconds)

```bash
# 1. Clone & install
git clone https://github.com/your-org/balai.git && cd balai
pip install -e ".[dev]"

# 2. Set your API key
cp .env.example .env
# Edit .env → set ANTHROPIC_API_KEY=sk-ant-...

# 3. Run the demo (CLI)
python -m balai --transport local

# 4. Or run the web UI
uvicorn balai.web:app --reload
# Open http://localhost:8000 → click "Start Session"

# 5. Run tests
pytest
```

## Architecture

```mermaid
graph TB
    subgraph "Balai Room (RoomTransport)"
        direction LR
        P[Penghulu<br/>Orchestrator]
        O[OpsAgent]
        C[CommitteeAgent]
        R1[Resident A]
        R2[Resident B]
        R3[Resident C]
        R4[Resident D]
        K1[LiftCo Express]
        K2[RapidLift Solutions]
    end

    subgraph "Transport Layer"
        LT[LocalTransport<br/>In-process bus]
        BT[BandTransport<br/>Band SDK wrapper]
    end

    subgraph "Core Logic (deterministic)"
        AL[Fair Allocation<br/>split by share-unit %]
        AU[Audit Log<br/>hash-chained JSONL]
    end

    subgraph "Human-in-the-Loop"
        CLI[CLI prompt]
        WEB[Web UI button]
    end

    P --> AL
    P --> AU
    P --> CLI
    P --> WEB
    P ---|TRANSPORT=local| LT
    P ---|TRANSPORT=band| BT

    subgraph "LLM Layer"
        CLAUDE[Claude API<br/>Sonnet / Haiku]
    end

    O & C & R1 & R2 & R3 & R4 & K1 & K2 --> CLAUDE
```

```
src/balai/
├── transports/        # RoomTransport interface + implementations
│   ├── base.py        #   Abstract base: connect, send, on_message, list_members
│   ├── local.py       #   In-process event bus (TRANSPORT=local)
│   └── band.py        #   Band SDK wrapper (TRANSPORT=band, stub with TODOs)
├── agents/
│   ├── base.py        # BalaiAgent: Claude-powered agent base class
│   └── prompts/       # Per-agent system prompts (.txt templates)
├── orchestrator/
│   └── penghulu.py    # Meeting flow: invite → quotes → evaluate → split → approve → seal
├── allocation/
│   └── split.py       # Deterministic fair cost split (Decimal, tested)
├── audit/
│   └── log.py         # Append-only, hash-chained JSONL audit log
├── config/
│   ├── loader.py      # YAML config + prompt template loading
│   └── scenario.yaml  # Seed data: building, residents, contractors, policies
├── web.py             # FastAPI + SSE web UI
├── run.py             # CLI runner
└── __main__.py        # python -m balai entry point

static/
└── index.html         # Single-page frontend (chat + split table + approval gate + audit)

tests/
├── test_allocation.py # 8 tests: split math, cap flagging, rounding, edge cases
├── test_audit.py      # 7 tests: chain integrity, tamper detection, persistence
└── test_transport.py  # 5 tests: connect, broadcast, @mention, disconnect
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

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | — | Claude API key |
| `TRANSPORT` | No | `local` | `local` or `band` |
| `BALAI_ORCHESTRATOR_MODEL` | No | `claude-sonnet-4-5-20250514` | Model for Penghulu |
| `BALAI_WORKER_MODEL` | No | `claude-haiku-4-5-20251001` | Model for worker agents |
| `THENVOI_REST_URL` | Band only | `https://app.band.ai` | Band REST API |
| `THENVOI_WS_URL` | Band only | — | Band WebSocket URL |

## Running Modes

### Local Mode (default, no Band account needed)
```bash
TRANSPORT=local python -m balai
# or
uvicorn balai.web:app --reload
```

### Band Mode (requires Band credentials)
```bash
pip install "balai[band]"
TRANSPORT=band python -m balai
```

See [NOTES.md](NOTES.md) for Band SDK integration details and what needs wiring.

## Tests

```bash
pytest -v
# 20 tests: allocation (8) + audit (7) + transport (5)
```

## Key Design Principles

- **gotong-royong**: Agents collaborate; the system is inherently communal
- **penghulu**: A trusted neutral arbiter — never takes sides, never auto-approves
- **Deterministic where it matters**: Cost math is pure code, not LLM; audit is hash-chained
- **Human-in-the-loop**: No resident's money is spent beyond their mandate without real human consent
- **Transparent**: Every action is logged, every hash is verifiable
