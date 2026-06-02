"use client";

import { useBalaiRoom } from "./BalaiRoomProvider";
import AgentAvatar from "./AgentAvatar";
import StatusBadge from "./StatusBadge";
import { AGENTS } from "./constants";
import type { AgentStatus } from "./types";

function useAgentStatuses(): Record<string, AgentStatus> {
  const { messages, status, pendingApproval } = useBalaiRoom();
  const statuses: Record<string, AgentStatus> = {};

  for (const agent of AGENTS) {
    statuses[agent.role] = "waiting";
  }

  if (status === "idle") return statuses;
  if (status === "done") {
    for (const agent of AGENTS) statuses[agent.role] = "completed";
    return statuses;
  }

  // Mark agents that have spoken as completed
  const spokenRoles = new Set(messages.map((m) => m.role));
  for (const role of spokenRoles) {
    if (statuses[role] !== undefined) statuses[role] = "completed";
  }

  // The last message sender is speaking
  if (messages.length > 0) {
    const lastRole = messages[messages.length - 1].role;
    if (statuses[lastRole] !== undefined) statuses[lastRole] = "speaking";
  }

  // Penghulu is always active when running
  if (status === "running" || status === "paused") {
    if (statuses.penghulu === "waiting") statuses.penghulu = "completed";
  }

  return statuses;
}

export default function AgentRoster() {
  const agentStatuses = useAgentStatuses();

  return (
    <div className="p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-3">
        Agent Roster
      </h3>
      <div className="space-y-1">
        {AGENTS.map((agent) => {
          const agentStatus = agentStatuses[agent.role];
          const isSpeaking = agentStatus === "speaking";

          return (
            <div
              key={agent.role}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-300 ${
                isSpeaking
                  ? "bg-[var(--card-elevated)] border border-[var(--glass-border)]"
                  : ""
              }`}
            >
              <AgentAvatar role={agent.role} size="sm" speaking={isSpeaking} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{agent.name}</p>
                <p className="text-[10px] text-[var(--muted-foreground)] truncate">
                  {agent.description}
                </p>
              </div>
              <StatusBadge
                variant={agentStatus}
                size="xs"
                pulse={isSpeaking}
              >
                {agentStatus === "speaking" ? "Live" : agentStatus === "completed" ? "Done" : "Idle"}
              </StatusBadge>
            </div>
          );
        })}
      </div>
    </div>
  );
}
