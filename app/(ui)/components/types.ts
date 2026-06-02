export interface RoomEvent {
  id: number;
  type: string;
  sender: string;
  content: string;
  role: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface ApprovalInfo {
  approvalId: string;
  residentName: string;
  amount: string;
  description: string;
}

export interface SplitShare {
  name: string;
  unitPct: number;
  amount: number;
  cap: number;
  exceedsCap: boolean;
}

export interface SplitResult {
  totalCost: number;
  shares: SplitShare[];
}

export type RoomStatus = "idle" | "running" | "paused" | "done";
export type MobileTab = "room" | "decision" | "audit";

export type OrchestratorPhase =
  | "opening"
  | "issue_report"
  | "quotes"
  | "committee_eval"
  | "cost_split"
  | "resident_consent"
  | "approval_gate"
  | "finalize"
  | "done";

export type AgentStatus =
  | "waiting"
  | "speaking"
  | "completed";

export interface AgentInfo {
  name: string;
  role: string;
  description: string;
}

export interface BalaiRoomContextValue {
  roomId: string | null;
  messages: RoomEvent[];
  splitResult: SplitResult | null;
  pendingApproval: ApprovalInfo | null;
  status: RoomStatus;
  starting: boolean;
  approving: boolean;
  mobileTab: MobileTab;
  currentPhase: OrchestratorPhase;
  handleStart: () => Promise<void>;
  handleApproval: (approved: boolean) => Promise<void>;
  setMobileTab: (tab: MobileTab) => void;
}
