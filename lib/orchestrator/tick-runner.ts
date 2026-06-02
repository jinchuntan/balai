/**
 * Tick runner — executes the actions produced by the state machine.
 *
 * Reads state from KV, calls nextTick(), executes actions (LLM, audit, events),
 * writes new state back to KV.
 */

import { nextTick } from "./state-machine";
import type {
  RoomState,
  TickAction,
  RoomEvent,
  AgentConversation,
} from "./types";
import {
  getRoomState,
  setRoomState,
  publishEvent,
  removeRunningRoom,
} from "@/lib/transport/kv";
import { callAgent } from "@/lib/llm/client";
import { createAuditEntry, type AuditEntry } from "@/lib/audit/chain";
import { db } from "@/lib/db/index";
import { auditEvents, approvals, rooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getOpsPrompt } from "@/lib/agents/ops";
import { getCommitteePrompt } from "@/lib/agents/committee";
import { getResidentPrompt } from "@/lib/agents/resident";
import { getContractorPrompt } from "@/lib/agents/contractor";

/**
 * Get the system prompt for an agent by name.
 */
function getAgentSystemPrompt(
  agentName: string,
  state: RoomState
): string {
  const scenario = state.scenarioData;

  if (agentName === "OpsAgent") {
    return getOpsPrompt(scenario);
  }
  if (agentName === "CommitteeAgent") {
    return getCommitteePrompt(scenario);
  }

  // Check if it's a resident
  const resident = scenario.residents.find((r) => r.name === agentName);
  if (resident) {
    return getResidentPrompt(resident, scenario.building.name);
  }

  // Check if it's a contractor
  const contractor = scenario.contractors.find(
    (c) => c.name === agentName
  );
  if (contractor) {
    return getContractorPrompt(contractor, scenario.building.name);
  }

  return `You are ${agentName}. Respond briefly and professionally.`;
}

/**
 * Execute one tick for a room. Returns the new state.
 */
export async function executeTick(roomId: string): Promise<RoomState | null> {
  const state = await getRoomState(roomId);
  if (!state) return null;

  // Don't tick rooms that are paused or done
  if (state.status === "paused" || state.status === "done") {
    return state;
  }

  const { newState, actions } = nextTick(state);

  // Execute actions in order
  let updatedState = { ...newState };

  for (const action of actions) {
    switch (action.type) {
      case "emit_event": {
        updatedState.eventCounter += 1;
        const event: RoomEvent = {
          ...action.event,
          id: updatedState.eventCounter,
          timestamp: Date.now() / 1000,
        };
        await publishEvent(roomId, event);
        break;
      }

      case "llm_call": {
        const agentName = action.agentName;

        // Ensure agent has conversation state
        if (!updatedState.agents[agentName]) {
          updatedState.agents[agentName] = {
            name: agentName,
            role: getAgentRole(agentName, updatedState),
            systemPrompt: getAgentSystemPrompt(agentName, updatedState),
            messages: [],
          };
        }

        const agent = updatedState.agents[agentName];

        // Add the prompt as a user message
        agent.messages.push({
          role: "user",
          content: `[SYSTEM]: ${action.prompt}`,
        });

        // Call LLM
        const response = await callAgent(
          agent.systemPrompt,
          agent.messages,
          action.model
        );

        // Add response to conversation history
        agent.messages.push({
          role: "assistant",
          content: response,
        });

        // Emit the response as a message event
        updatedState.eventCounter += 1;
        const responseEvent: RoomEvent = {
          id: updatedState.eventCounter,
          type: "message",
          sender: agentName,
          content: response,
          role: agent.role,
          timestamp: Date.now() / 1000,
        };
        await publishEvent(roomId, responseEvent);
        break;
      }

      case "audit": {
        const entry = createAuditEntry(
          action.actor,
          action.action,
          action.payload,
          updatedState.lastAuditHash
        );
        updatedState.lastAuditHash = entry.entryHash;

        // Write to Postgres
        try {
          await db.insert(auditEvents).values({
            roomId,
            actor: entry.actor,
            type: entry.action,
            payload: entry.payload,
            prevHash: entry.prevHash,
            hash: entry.entryHash,
          });
        } catch (error) {
          console.error("Failed to write audit entry:", error);
        }
        break;
      }

      case "create_approval": {
        try {
          const [inserted] = await db
            .insert(approvals)
            .values({
              roomId,
              residentName: action.residentName,
              amount: action.amount,
              description: action.description,
              status: "pending",
            })
            .returning({ id: approvals.id });

          updatedState.pendingApproval = {
            id: inserted.id,
            residentName: action.residentName,
            amount: action.amount,
            description: action.description,
          };

          // Emit approval_required event
          updatedState.eventCounter += 1;
          const approvalEvent: RoomEvent = {
            id: updatedState.eventCounter,
            type: "approval_required",
            sender: "Penghulu",
            content: JSON.stringify({
              approvalId: inserted.id,
              residentName: action.residentName,
              amount: action.amount,
              description: action.description,
            }),
            role: "system",
            timestamp: Date.now() / 1000,
          };
          await publishEvent(roomId, approvalEvent);
        } catch (error) {
          console.error("Failed to create approval:", error);
        }
        break;
      }

      case "set_status": {
        updatedState.status = action.status;
        if (action.status === "done") {
          await removeRunningRoom(roomId);
          try {
            await db
              .update(rooms)
              .set({ status: "done", updatedAt: new Date() })
              .where(eq(rooms.id, roomId));
          } catch (error) {
            console.error("Failed to update room status:", error);
          }
        }
        break;
      }

      case "schedule_next_tick": {
        // The caller (route handler) will handle this via waitUntil
        break;
      }
    }
  }

  // Save updated state
  await setRoomState(roomId, updatedState);

  return updatedState;
}

function getAgentRole(agentName: string, state: RoomState): string {
  if (agentName === "OpsAgent") return "ops";
  if (agentName === "CommitteeAgent") return "committee";
  if (state.scenarioData.residents.some((r) => r.name === agentName))
    return "resident";
  if (state.scenarioData.contractors.some((c) => c.name === agentName))
    return "contractor";
  return "unknown";
}

/**
 * Check if the latest tick result wants to schedule another tick.
 */
export function shouldScheduleNextTick(
  state: RoomState,
  actions: TickAction[]
): boolean {
  return actions.some((a) => a.type === "schedule_next_tick");
}
