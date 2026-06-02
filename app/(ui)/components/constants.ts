import type { AgentInfo, OrchestratorPhase } from "./types";

export const AGENTS: AgentInfo[] = [
  { name: "Penghulu", role: "penghulu", description: "Neutral Arbiter" },
  { name: "OpsAgent", role: "ops", description: "Operations & Maintenance" },
  { name: "CommitteeAgent", role: "committee", description: "Governance & Policy" },
  { name: "Residents", role: "resident", description: "Property Owners" },
  { name: "Contractors", role: "contractor", description: "Repair Vendors" },
];

export const ROLE_CARD_CLASSES: Record<string, string> = {
  penghulu: "border-l-[var(--penghulu)] bg-[rgba(168,85,247,0.08)]",
  ops: "border-l-[var(--ops)] bg-[rgba(234,179,8,0.08)]",
  committee: "border-l-[var(--committee)] bg-[rgba(6,182,212,0.08)]",
  resident: "border-l-[var(--resident)] bg-[rgba(34,197,94,0.08)]",
  contractor: "border-l-[var(--contractor)] bg-[rgba(59,130,246,0.08)]",
  system: "border-l-[var(--muted-foreground)] bg-[rgba(139,149,168,0.05)]",
};

export const ROLE_BADGE_CLASSES: Record<string, string> = {
  penghulu: "bg-[rgba(168,85,247,0.15)] text-[#c084fc] border border-[rgba(168,85,247,0.25)]",
  ops: "bg-[rgba(234,179,8,0.15)] text-[#fde047] border border-[rgba(234,179,8,0.25)]",
  committee: "bg-[rgba(6,182,212,0.15)] text-[#67e8f9] border border-[rgba(6,182,212,0.25)]",
  resident: "bg-[rgba(34,197,94,0.15)] text-[#86efac] border border-[rgba(34,197,94,0.25)]",
  contractor: "bg-[rgba(59,130,246,0.15)] text-[#93c5fd] border border-[rgba(59,130,246,0.25)]",
  system: "bg-[rgba(139,149,168,0.15)] text-[var(--muted-foreground)] border border-[rgba(139,149,168,0.25)]",
};

export const ROLE_AVATAR_BG: Record<string, string> = {
  penghulu: "bg-[rgba(168,85,247,0.2)]",
  ops: "bg-[rgba(234,179,8,0.2)]",
  committee: "bg-[rgba(6,182,212,0.2)]",
  resident: "bg-[rgba(34,197,94,0.2)]",
  contractor: "bg-[rgba(59,130,246,0.2)]",
  system: "bg-[rgba(139,149,168,0.1)]",
};

export const ROLE_COLORS: Record<string, string> = {
  penghulu: "var(--penghulu)",
  ops: "var(--ops)",
  committee: "var(--committee)",
  resident: "var(--resident)",
  contractor: "var(--contractor)",
  system: "var(--muted-foreground)",
};

export const WORKFLOW_PHASES: { phase: OrchestratorPhase; label: string }[] = [
  { phase: "opening", label: "Opening" },
  { phase: "issue_report", label: "Issue Report" },
  { phase: "quotes", label: "Vendor Quotes" },
  { phase: "committee_eval", label: "Committee Review" },
  { phase: "cost_split", label: "Fair Cost Split" },
  { phase: "resident_consent", label: "Resident Consent" },
  { phase: "approval_gate", label: "Human Approval" },
  { phase: "finalize", label: "Finalize" },
  { phase: "done", label: "Audit Sealed" },
];
