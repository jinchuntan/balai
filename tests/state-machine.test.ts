import { describe, it, expect } from "vitest";
import { nextTick } from "@/lib/orchestrator/state-machine";
import type { RoomState } from "@/lib/orchestrator/types";
import { brokenLiftScenario } from "@/lib/scenarios/broken-lift";
import { GENESIS_HASH } from "@/lib/audit/chain";

function makeState(
  overrides: Partial<RoomState> = {}
): RoomState {
  return {
    id: "test-room",
    status: "running",
    scenario: "broken-lift",
    turn: 0,
    phase: "opening",
    agents: {},
    pendingApproval: null,
    chosenQuote: null,
    splitResult: null,
    consents: {},
    currentContractorIndex: 0,
    currentResidentIndex: 0,
    eventCounter: 0,
    scenarioData: brokenLiftScenario,
    lastAuditHash: GENESIS_HASH,
    ...overrides,
  };
}

describe("state machine", () => {
  it("opening → emits welcome + transitions to issue_report", () => {
    const state = makeState({ phase: "opening" });
    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("issue_report");
    expect(newState.turn).toBe(1);

    const events = actions.filter((a) => a.type === "emit_event");
    expect(events.length).toBe(1);
    expect(
      events[0].type === "emit_event" &&
        events[0].event.sender === "Penghulu"
    ).toBe(true);

    const audits = actions.filter((a) => a.type === "audit");
    expect(audits.length).toBe(1);

    expect(actions.some((a) => a.type === "schedule_next_tick")).toBe(
      true
    );
  });

  it("issue_report → produces LLM call for OpsAgent", () => {
    const state = makeState({ phase: "issue_report" });
    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("quotes");
    expect(newState.currentContractorIndex).toBe(0);

    const llmCalls = actions.filter((a) => a.type === "llm_call");
    expect(llmCalls.length).toBe(1);
    expect(
      llmCalls[0].type === "llm_call" &&
        llmCalls[0].agentName === "OpsAgent"
    ).toBe(true);
  });

  it("quotes → calls each contractor one per tick", () => {
    // First contractor
    const state1 = makeState({
      phase: "quotes",
      currentContractorIndex: 0,
    });
    const { newState: s1, actions: a1 } = nextTick(state1);

    const llm1 = a1.filter((a) => a.type === "llm_call");
    expect(llm1.length).toBe(1);
    expect(
      llm1[0].type === "llm_call" &&
        llm1[0].agentName === "LiftCo Express"
    ).toBe(true);
    expect(s1.currentContractorIndex).toBe(1);

    // Second contractor
    const state2 = makeState({
      phase: "quotes",
      currentContractorIndex: 1,
    });
    const { newState: s2, actions: a2 } = nextTick(state2);

    const llm2 = a2.filter((a) => a.type === "llm_call");
    expect(llm2.length).toBe(1);
    expect(
      llm2[0].type === "llm_call" &&
        llm2[0].agentName === "RapidLift Solutions"
    ).toBe(true);
    expect(s2.currentContractorIndex).toBe(2);

    // Past last contractor → transition
    const state3 = makeState({
      phase: "quotes",
      currentContractorIndex: 2,
    });
    const { newState: s3 } = nextTick(state3);
    expect(s3.phase).toBe("committee_eval");
  });

  it("committee_eval → LLM call for CommitteeAgent", () => {
    const state = makeState({ phase: "committee_eval" });
    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("cost_split");

    const llmCalls = actions.filter((a) => a.type === "llm_call");
    expect(llmCalls.length).toBe(1);
    expect(
      llmCalls[0].type === "llm_call" &&
        llmCalls[0].agentName === "CommitteeAgent"
    ).toBe(true);
  });

  it("cost_split → computes split, no LLM", () => {
    const state = makeState({ phase: "cost_split" });
    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("resident_consent");
    expect(newState.currentResidentIndex).toBe(0);
    expect(newState.splitResult).not.toBeNull();
    expect(newState.chosenQuote).not.toBeNull();
    expect(newState.chosenQuote!.contractor).toBe("LiftCo Express");
    expect(newState.splitResult!.totalCost).toBe(18000);

    // No LLM calls in cost_split
    const llmCalls = actions.filter((a) => a.type === "llm_call");
    expect(llmCalls.length).toBe(0);
  });

  it("resident_consent — auto-consents when within cap", () => {
    const state = makeState({
      phase: "resident_consent",
      currentResidentIndex: 0,
      splitResult: {
        totalCost: 18000,
        shares: [
          {
            name: "Resident A",
            unitPct: 30,
            amount: 5400,
            cap: 6000,
            exceedsCap: false,
          },
          {
            name: "Resident B",
            unitPct: 25,
            amount: 4500,
            cap: 5000,
            exceedsCap: false,
          },
        ],
        needsHumanApproval: false,
        flaggedResidents: [],
      },
      chosenQuote: {
        contractor: "LiftCo Express",
        price: 18000,
        etaDays: 3,
        scope: "test",
        warrantyMonths: 6,
      },
    });

    const { newState, actions } = nextTick(state);

    expect(newState.consents["Resident A"]).toBe(true);
    expect(newState.currentResidentIndex).toBe(1);
    expect(actions.some((a) => a.type === "schedule_next_tick")).toBe(
      true
    );
  });

  it("resident_consent — pauses for approval when exceeds cap", () => {
    const state = makeState({
      phase: "resident_consent",
      currentResidentIndex: 0,
      splitResult: {
        totalCost: 18000,
        shares: [
          {
            name: "Resident C",
            unitPct: 25,
            amount: 4500,
            cap: 4000,
            exceedsCap: true,
          },
        ],
        needsHumanApproval: true,
        flaggedResidents: ["Resident C"],
      },
      chosenQuote: {
        contractor: "LiftCo Express",
        price: 18000,
        etaDays: 3,
        scope: "test",
        warrantyMonths: 6,
      },
    });

    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("approval_gate");
    expect(
      actions.some((a) => a.type === "create_approval")
    ).toBe(true);
    expect(
      actions.some(
        (a) =>
          a.type === "set_status" && a.status === "paused"
      )
    ).toBe(true);
    // Should NOT schedule next tick
    expect(
      actions.some((a) => a.type === "schedule_next_tick")
    ).toBe(false);
  });

  it("approval_gate → resumes after approval", () => {
    const state = makeState({
      phase: "approval_gate",
      currentResidentIndex: 0,
      consents: { "Resident C": true },
      splitResult: {
        totalCost: 18000,
        shares: [
          {
            name: "Resident C",
            unitPct: 25,
            amount: 4500,
            cap: 4000,
            exceedsCap: true,
          },
        ],
        needsHumanApproval: true,
        flaggedResidents: ["Resident C"],
      },
      chosenQuote: {
        contractor: "LiftCo Express",
        price: 18000,
        etaDays: 3,
        scope: "test",
        warrantyMonths: 6,
      },
    });

    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("resident_consent");
    expect(newState.currentResidentIndex).toBe(1);
    expect(
      actions.some(
        (a) =>
          a.type === "set_status" && a.status === "running"
      )
    ).toBe(true);
    expect(
      actions.some((a) => a.type === "schedule_next_tick")
    ).toBe(true);
  });

  it("finalize — emits decision when all consents true", () => {
    const state = makeState({
      phase: "finalize",
      consents: {
        "Resident A": true,
        "Resident B": true,
        "Resident C": true,
        "Resident D": true,
      },
      splitResult: {
        totalCost: 18000,
        shares: [
          {
            name: "Resident A",
            unitPct: 30,
            amount: 5400,
            cap: 6000,
            exceedsCap: false,
          },
        ],
        needsHumanApproval: false,
        flaggedResidents: [],
      },
      chosenQuote: {
        contractor: "LiftCo Express",
        price: 18000,
        etaDays: 3,
        scope: "Full motor replacement",
        warrantyMonths: 6,
      },
    });

    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("done");
    const events = actions.filter((a) => a.type === "emit_event");
    expect(events.length).toBeGreaterThan(0);
    expect(
      events[0].type === "emit_event" &&
        events[0].event.content.includes("Decision Finalized")
    ).toBe(true);
  });

  it("done → no-op", () => {
    const state = makeState({ phase: "done", status: "done" });
    const { newState, actions } = nextTick(state);

    expect(newState.phase).toBe("done");
    expect(actions.length).toBe(0);
  });
});
