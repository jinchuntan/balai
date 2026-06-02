/**
 * Orchestrator types — room state, phases, events.
 *
 * The orchestrator is an event-driven state machine. Each tick is one
 * function invocation that advances the room by one phase.
 */

import type { SplitResult } from "@/lib/allocation/split";
import type { Scenario, Quote } from "@/lib/scenarios/broken-lift";

/**
 * Orchestrator phases — one per tick.
 * Contractor/resident indices are tracked separately in state.
 */
export type OrchestratorPhase =
  | "opening"
  | "issue_report"
  | "quotes" // index tracked by currentContractorIndex
  | "committee_eval"
  | "cost_split"
  | "resident_consent" // index tracked by currentResidentIndex
  | "approval_gate"
  | "finalize"
  | "done";

export interface AgentConversation {
  name: string;
  role: string;
  systemPrompt: string;
  messages: { role: "user" | "assistant"; content: string }[];
}

export interface PendingApproval {
  id: string;
  residentName: string;
  amount: string;
  description: string;
}

export interface RoomEvent {
  id: number;
  type: string;
  sender: string;
  content: string;
  role: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface RoomState {
  id: string;
  status: "idle" | "running" | "paused" | "done";
  scenario: string;
  turn: number;
  phase: OrchestratorPhase;
  agents: Record<string, AgentConversation>;
  pendingApproval: PendingApproval | null;
  chosenQuote: (Quote & { contractor: string }) | null;
  splitResult: SplitResult | null;
  consents: Record<string, boolean>;
  currentContractorIndex: number;
  currentResidentIndex: number;
  eventCounter: number;
  scenarioData: Scenario;
  lastAuditHash: string;
}

/**
 * Actions the tick runner must execute after a state transition.
 */
export type TickAction =
  | {
      type: "emit_event";
      event: Omit<RoomEvent, "id" | "timestamp">;
    }
  | {
      type: "llm_call";
      agentName: string;
      prompt: string;
      model?: "orchestrator" | "worker";
    }
  | {
      type: "audit";
      actor: string;
      action: string;
      payload: Record<string, unknown>;
    }
  | {
      type: "create_approval";
      residentName: string;
      amount: string;
      description: string;
    }
  | {
      type: "set_status";
      status: RoomState["status"];
    }
  | {
      type: "schedule_next_tick";
    };

export interface TickResult {
  newState: RoomState;
  actions: TickAction[];
}
