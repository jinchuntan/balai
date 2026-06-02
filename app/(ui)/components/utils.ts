import type { RoomEvent, RoomStatus, SplitResult, ApprovalInfo, OrchestratorPhase } from "./types";
import React from "react";

export function inferPhase(
  messages: RoomEvent[],
  status: RoomStatus,
  splitResult: SplitResult | null,
  pendingApproval: ApprovalInfo | null,
): OrchestratorPhase {
  if (status === "idle") return "opening";
  if (status === "done") return "done";
  if (pendingApproval) return "approval_gate";

  if (messages.length === 0) return "opening";

  // Check for finalization
  const lastMsg = messages[messages.length - 1];
  if (lastMsg?.metadata && "scenarioComplete" in lastMsg.metadata) return "done";

  // Cost split present → check if residents have spoken after it
  if (splitResult) {
    const splitMsgIdx = messages.findIndex(
      (m) => m.metadata && "splitResult" in m.metadata,
    );
    const hasResidentAfterSplit = messages.some(
      (m, i) => i > splitMsgIdx && m.role === "resident",
    );
    if (hasResidentAfterSplit) return "resident_consent";
    return "cost_split";
  }

  if (messages.some((m) => m.role === "committee")) return "committee_eval";
  if (messages.some((m) => m.role === "contractor")) return "quotes";
  if (messages.some((m) => m.role === "ops")) return "issue_report";

  return "opening";
}

/** Simple markdown-like bold formatting */
export function formatContent(content: string): React.ReactNode {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return React.createElement("strong", { key: i }, part.slice(2, -2));
    }
    return part;
  });
}
