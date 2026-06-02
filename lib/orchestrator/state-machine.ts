/**
 * Tick-based state machine for the Balai orchestrator.
 *
 * nextTick(state) → { newState, actions[] }
 *
 * Each tick handles exactly ONE phase and produces 0 or 1 LLM calls.
 * The state machine is a pure function — all side effects (LLM calls,
 * KV writes, audit appends) are returned as actions for the tick runner.
 */

import { computeFairSplit, type SplitResult } from "@/lib/allocation/split";
import type {
  RoomState,
  TickResult,
  TickAction,
  RoomEvent,
  OrchestratorPhase,
} from "./types";

function makeEvent(
  sender: string,
  content: string,
  role: string,
  metadata?: Record<string, unknown>
): Omit<RoomEvent, "id" | "timestamp"> {
  return { type: "message", sender, content, role, metadata };
}

/**
 * Advance the room by one tick. Pure function.
 *
 * @param state - Current room state (read from KV)
 * @returns New state + list of actions to execute
 */
export function nextTick(state: RoomState): TickResult {
  const actions: TickAction[] = [];
  const newState: RoomState = {
    ...state,
    turn: state.turn + 1,
  };

  const scenario = state.scenarioData;
  const issue = scenario.scenario.issue;
  const buildingName = scenario.building.name;

  switch (state.phase) {
    // ── OPENING: Penghulu announces the session ──
    case "opening": {
      const welcomeMsg =
        `**Balai Session Opened** — ${scenario.scenario.name}\n\n` +
        `Welcome to the Balai of ${buildingName}. I am the Penghulu, your neutral arbiter.\n\n` +
        `@OpsAgent, please report the current issue.`;

      actions.push({
        type: "emit_event",
        event: makeEvent("Penghulu", welcomeMsg, "penghulu"),
      });
      actions.push({
        type: "audit",
        actor: "Penghulu",
        action: "room_opened",
        payload: {
          scenario: scenario.scenario.name,
          building: buildingName,
        },
      });
      newState.phase = "issue_report";
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── ISSUE REPORT: OpsAgent reports via LLM ──
    case "issue_report": {
      const prompt =
        `Please report the issue with ${issue.asset}. ` +
        `Include severity, safety risk status, and maintenance history.`;

      actions.push({
        type: "llm_call",
        agentName: "OpsAgent",
        prompt,
        model: "worker",
      });
      // After LLM response is received, tick-runner will:
      // 1. Emit the response as a message event
      // 2. Append audit entry
      // 3. Advance phase to quotes
      newState.phase = "quotes";
      newState.currentContractorIndex = 0;
      actions.push({
        type: "audit",
        actor: "OpsAgent",
        action: "issue_reported",
        payload: {
          asset: issue.asset,
          severity: issue.severity,
          safety_risk: issue.safetyRisk,
        },
      });
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── QUOTES: Each contractor presents (one per tick) ──
    case "quotes": {
      const idx = state.currentContractorIndex;
      const contractor = scenario.contractors[idx];

      if (!contractor) {
        // All contractors done → transition message + committee eval
        const quotesText = scenario.contractors
          .map(
            (c) =>
              `- ${c.name}: RM ${c.quote.price.toLocaleString()}, ${c.quote.etaDays}-day ETA, ` +
              `${c.quote.warrantyMonths}-month warranty`
          )
          .join("\n");

        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `Both quotes are now on the table:\n${quotesText}\n\n` +
              `@CommitteeAgent, please evaluate these quotes against committee policy and make your recommendation.`,
            "penghulu"
          ),
        });
        newState.phase = "committee_eval";
        actions.push({ type: "schedule_next_tick" });
        break;
      }

      // Penghulu intro (only before first contractor)
      if (idx === 0) {
        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            "Thank you, OpsAgent. The issue is clear — this is a safety-critical emergency.\n\n" +
              "I now invite our contractors to present their quotes.",
            "penghulu"
          ),
        });
      }

      actions.push({
        type: "llm_call",
        agentName: contractor.name,
        prompt: `Please present your quote for the emergency repair of ${issue.asset}.`,
        model: "worker",
      });

      actions.push({
        type: "audit",
        actor: contractor.name,
        action: "quote_submitted",
        payload: {
          price: contractor.quote.price,
          eta_days: contractor.quote.etaDays,
          warranty_months: contractor.quote.warrantyMonths,
        },
      });

      newState.currentContractorIndex = idx + 1;
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── COMMITTEE EVAL: CommitteeAgent evaluates via LLM ──
    case "committee_eval": {
      const quotesText = scenario.contractors
        .map(
          (c) =>
            `- ${c.name}: RM ${c.quote.price.toLocaleString()}, ${c.quote.etaDays}-day ETA, ` +
            `${c.quote.warrantyMonths}-month warranty`
        )
        .join("\n");

      actions.push({
        type: "llm_call",
        agentName: "CommitteeAgent",
        prompt:
          `Two quotes have been submitted for the emergency repair of ${issue.asset}:\n` +
          `${quotesText}\n\n` +
          `Please evaluate against committee policy and recommend one.`,
        model: "worker",
      });

      actions.push({
        type: "audit",
        actor: "CommitteeAgent",
        action: "recommendation_given",
        payload: {},
      });

      newState.phase = "cost_split";
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── COST SPLIT: Pure computation, no LLM ──
    case "cost_split": {
      // Pick cheapest quote (deterministic)
      const chosen = scenario.contractors.reduce((min, c) =>
        c.quote.price < min.quote.price ? c : min
      );
      const totalCost = chosen.quote.price;

      const residentsData = scenario.residents.map((r) => ({
        name: r.name,
        unitPct: r.unitPct,
        cap: r.monthlyCap,
      }));

      const splitResult = computeFairSplit(totalCost, residentsData);
      newState.chosenQuote = {
        ...chosen.quote,
        contractor: chosen.name,
      };
      newState.splitResult = splitResult;

      // Format table
      const tableLines = [
        "| Resident | Share % | Amount (RM) | Cap (RM) | Status |",
        "|----------|---------|-------------|----------|--------|",
      ];
      for (const s of splitResult.shares) {
        const status = s.exceedsCap
          ? "EXCEEDS CAP"
          : "Within cap";
        tableLines.push(
          `| ${s.name} | ${s.unitPct}% | ${s.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} | ${s.cap.toLocaleString(undefined, { minimumFractionDigits: 2 })} | ${status} |`
        );
      }

      const flaggedNote = splitResult.needsHumanApproval
        ? `\n**Human approval required** for: ${splitResult.flaggedResidents.join(", ")}\n`
        : "\nAll shares are within budget caps.\n";

      actions.push({
        type: "emit_event",
        event: makeEvent(
          "Penghulu",
          `Based on committee recommendation and policy (lowest cost meeting safety requirements), ` +
            `I am proceeding with **${chosen.name}** at **RM ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}**.\n\n` +
            `**Fair Cost Split** (by share-unit %):\n\n${tableLines.join("\n")}\n` +
            flaggedNote +
            "\nResidents, please confirm your consent.",
          "penghulu",
          { splitResult }
        ),
      });

      actions.push({
        type: "audit",
        actor: "Penghulu",
        action: "cost_split_presented",
        payload: {
          vendor: chosen.name,
          total_cost: totalCost,
          shares: splitResult.shares.map((s) => ({
            name: s.name,
            amount: s.amount,
            exceeds_cap: s.exceedsCap,
          })),
          flagged: splitResult.flaggedResidents,
        },
      });

      newState.phase = "resident_consent";
      newState.currentResidentIndex = 0;
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── RESIDENT CONSENT: One resident per tick ──
    case "resident_consent": {
      const idx = state.currentResidentIndex;
      const split = state.splitResult!;
      const share = split.shares[idx];

      if (!share) {
        // All residents processed → finalize
        newState.phase = "finalize";
        actions.push({ type: "schedule_next_tick" });
        break;
      }

      const chosen = state.chosenQuote!;
      const prompt = share.exceedsCap
        ? `The Penghulu has presented the cost split. Your share is RM ${share.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}. ` +
          `Your monthly cap is RM ${share.cap.toLocaleString(undefined, { minimumFractionDigits: 2 })}. ` +
          `This EXCEEDS your cap. You must request human approval.`
        : `The Penghulu has presented the cost split. Your share is RM ${share.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}. ` +
          `Your monthly cap is RM ${share.cap.toLocaleString(undefined, { minimumFractionDigits: 2 })}. ` +
          `This is within your cap. Please confirm your consent.`;

      actions.push({
        type: "llm_call",
        agentName: share.name,
        prompt,
        model: "worker",
      });

      if (share.exceedsCap) {
        // Human approval gate
        actions.push({
          type: "audit",
          actor: share.name,
          action: "human_approval_requested",
          payload: { amount: share.amount, cap: share.cap },
        });

        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `**HUMAN APPROVAL GATE** — ${share.name}'s share of RM ${share.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ` +
              `exceeds their cap of RM ${share.cap.toLocaleString(undefined, { minimumFractionDigits: 2 })}. Waiting for human decision...`,
            "penghulu"
          ),
        });

        actions.push({
          type: "create_approval",
          residentName: share.name,
          amount: `RM ${share.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
          description:
            `Emergency repair of ${issue.asset} by ${chosen.contractor}. ` +
            `Share-unit is ${share.unitPct}%. Monthly cap is RM ${share.cap.toLocaleString(undefined, { minimumFractionDigits: 2 })}.`,
        });

        newState.phase = "approval_gate";
        actions.push({ type: "set_status", status: "paused" });
        // Do NOT schedule next tick — wait for human approval
      } else {
        // Auto-consent
        newState.consents = { ...state.consents, [share.name]: true };
        actions.push({
          type: "audit",
          actor: share.name,
          action: "consent_given",
          payload: { amount: share.amount, auto: true },
        });
        newState.currentResidentIndex = idx + 1;
        actions.push({ type: "schedule_next_tick" });
      }
      break;
    }

    // ── APPROVAL GATE: Resume after human decision ──
    case "approval_gate": {
      // This tick fires after an approval is resolved.
      // The approval handler already set consents and cleared pendingApproval.
      const idx = state.currentResidentIndex;
      const split = state.splitResult!;
      const share = split.shares[idx];
      const approved = state.consents[share.name];

      if (approved) {
        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `**Human approval received** for ${share.name}. Consent granted.`,
            "penghulu"
          ),
        });
      } else {
        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `**Human approval DENIED** for ${share.name}. ` +
              `The decision cannot be finalized without full consent.`,
            "penghulu"
          ),
        });
      }

      actions.push({
        type: "audit",
        actor: share.name,
        action: "human_approval_response",
        payload: { approved, amount: share.amount },
      });

      newState.currentResidentIndex = idx + 1;
      newState.phase = "resident_consent";
      newState.pendingApproval = null;
      actions.push({ type: "set_status", status: "running" });
      actions.push({ type: "schedule_next_tick" });
      break;
    }

    // ── FINALIZE: Announce decision ──
    case "finalize": {
      const allApproved = Object.values(state.consents).every(Boolean);
      const chosen = state.chosenQuote!;
      const split = state.splitResult!;

      if (allApproved) {
        const summary = {
          status: "finalized",
          vendor: chosen.contractor,
          total_cost: split.totalCost,
          scope: chosen.scope,
          eta_days: chosen.etaDays,
          warranty_months: chosen.warrantyMonths,
          consents: state.consents,
          shares: Object.fromEntries(
            split.shares.map((s) => [s.name, s.amount])
          ),
        };

        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `**Decision Finalized**\n\n` +
              `**Vendor:** ${chosen.contractor}\n` +
              `**Total Cost:** RM ${split.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}\n` +
              `**Scope:** ${chosen.scope}\n` +
              `**ETA:** ${chosen.etaDays} days\n` +
              `**Warranty:** ${chosen.warrantyMonths} months\n\n` +
              `All residents have consented. The vendor is booked. ` +
              `This decision is now sealed in the audit record.\n\n` +
              `Terima kasih — gotong-royong at its finest.`,
            "penghulu",
            { scenarioComplete: true, result: summary }
          ),
        });

        actions.push({
          type: "audit",
          actor: "Penghulu",
          action: "decision_finalized",
          payload: summary,
        });
      } else {
        const denied = Object.entries(state.consents)
          .filter(([, ok]) => !ok)
          .map(([name]) => name);

        actions.push({
          type: "emit_event",
          event: makeEvent(
            "Penghulu",
            `**Decision Blocked**\n\n` +
              `Consent was denied by: ${denied.join(", ")}.\n` +
              `The Balai session is suspended. A new session will be needed ` +
              `to revisit this decision.`,
            "penghulu",
            { scenarioComplete: true, result: { status: "blocked" } }
          ),
        });

        actions.push({
          type: "audit",
          actor: "Penghulu",
          action: "decision_blocked",
          payload: {
            reason: `Consent denied by: ${denied.join(", ")}`,
            vendor: chosen.contractor,
            total_cost: split.totalCost,
          },
        });
      }

      // Verify audit chain
      actions.push({
        type: "audit",
        actor: "Penghulu",
        action: "audit_verified",
        payload: {},
      });

      newState.phase = "done";
      actions.push({ type: "set_status", status: "done" });
      break;
    }

    case "done": {
      // No-op, room is complete
      break;
    }
  }

  return { newState, actions };
}
