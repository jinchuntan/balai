import type { RoomEvent, SplitResult, ApprovalInfo } from "@/app/(ui)/components/types";

export const DEMO_ROOM_ID = "demo-room-00000001";

// ── Messages ──

const t0 = Math.floor(Date.now() / 1000);

export interface DemoStep {
  message: RoomEvent;
  /** If set, inject splitResult into context at this step */
  splitResult?: SplitResult;
  /** If set, inject pendingApproval at this step */
  approval?: ApprovalInfo;
  /** If set, mark scenario complete */
  done?: boolean;
}

export const DEMO_STEPS: DemoStep[] = [
  // 1 — Penghulu opens
  {
    message: {
      id: 1,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0,
      content:
        "I am opening this Balai session for the **Emergency Lift B Repair** at Taman Gotong-Royong Residences. I will coordinate the agents, collect vendor options, verify policy constraints, and pause the workflow if human consent is required.",
    },
  },
  // 2 — OpsAgent reports
  {
    message: {
      id: 2,
      type: "message",
      sender: "OpsAgent",
      role: "ops",
      timestamp: t0 + 8,
      content:
        "**Lift B has failed its safety inspection.** The motor controller is unresponsive and the cabin is locked between floors 3 and 4. The maintenance technician recommends immediate repair before residents are allowed to use it again. This is classified as a **critical safety issue**.",
    },
  },
  // 3 — Contractor A quote
  {
    message: {
      id: 3,
      type: "message",
      sender: "LiftCo Express",
      role: "contractor",
      timestamp: t0 + 18,
      content:
        "We can complete the motor controller replacement within **24 hours** at **RM 4,800**, including emergency labour, parts, and a 6-month warranty. We have the parts in stock and a certified technician available tomorrow morning.",
    },
  },
  // 4 — Contractor B quote
  {
    message: {
      id: 4,
      type: "message",
      sender: "RapidLift Solutions",
      role: "contractor",
      timestamp: t0 + 28,
      content:
        "We can complete the repair within **48 hours** at **RM 4,250**, but parts availability is not guaranteed — we may need to order the controller module, which could delay the timeline to 72 hours. We offer a 3-month warranty.",
    },
  },
  // 5 — Committee reviews
  {
    message: {
      id: 5,
      type: "message",
      sender: "CommitteeAgent",
      role: "committee",
      timestamp: t0 + 40,
      content:
        "I have reviewed both quotes against the **Emergency Maintenance Policy (Section 4.2)**. Given that this is a critical safety issue affecting resident access, the policy permits urgent vendor selection without a full tender process. **LiftCo Express** is more expensive but offers guaranteed parts, faster completion, and a longer warranty. RapidLift Solutions carries supply-chain risk that could extend downtime. I recommend **LiftCo Express**.",
    },
  },
  // 6 — Penghulu recommends
  {
    message: {
      id: 6,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0 + 50,
      content:
        "Based on safety urgency, guaranteed completion time, and warranty coverage, I recommend **LiftCo Express at RM 4,800**. I will now calculate a fair cost split across all residents based on their unit share percentages.",
    },
  },
  // 7 — Cost split
  {
    message: {
      id: 7,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0 + 55,
      content:
        "**Fair Cost Split** has been calculated. Total repair cost: **RM 4,800.00**. Each resident's share is based on their unit percentage. I will now check each share against mandate caps.",
      metadata: {
        splitResult: {
          totalCost: 4800,
          shares: [
            { name: "Resident A", unitPct: 33.33, amount: 1600, cap: 1200, exceedsCap: true },
            { name: "Resident B", unitPct: 25.0, amount: 1200, cap: 1500, exceedsCap: false },
            { name: "Resident C", unitPct: 20.83, amount: 1000, cap: 1500, exceedsCap: false },
            { name: "Resident D", unitPct: 20.84, amount: 1000, cap: 1500, exceedsCap: false },
          ],
        },
      },
    },
    splitResult: {
      totalCost: 4800,
      shares: [
        { name: "Resident A", unitPct: 33.33, amount: 1600, cap: 1200, exceedsCap: true },
        { name: "Resident B", unitPct: 25.0, amount: 1200, cap: 1500, exceedsCap: false },
        { name: "Resident C", unitPct: 20.83, amount: 1000, cap: 1500, exceedsCap: false },
        { name: "Resident D", unitPct: 20.84, amount: 1000, cap: 1500, exceedsCap: false },
      ],
    },
  },
  // 8 — Resident consent notice
  {
    message: {
      id: 8,
      type: "message",
      sender: "Resident A",
      role: "resident",
      timestamp: t0 + 62,
      content:
        "My share of **RM 1,600.00** exceeds my pre-approved mandate cap of **RM 1,200.00** by RM 400. I cannot auto-approve this amount. **Human approval is required** before I can consent to this expenditure.",
    },
  },
  // 9 — Approval gate
  {
    message: {
      id: 9,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0 + 65,
      content:
        "The workflow is now **paused**. Resident A's share exceeds their mandate cap. A human decision-maker must approve or reject this expenditure before the repair can proceed.",
    },
    approval: {
      approvalId: "demo-approval-001",
      residentName: "Resident A",
      amount: "RM 1,600.00",
      description:
        "Resident A's share of RM 1,600.00 exceeds their mandate cap of RM 1,200.00 by RM 400.00. Human approval is required to proceed with the emergency lift repair.",
    },
  },
  // 10 — Post-approval finalization (only shown after user approves)
  {
    message: {
      id: 10,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0 + 75,
      content:
        "**Human approval has been recorded.** Resident A's expenditure of RM 1,600.00 is authorized. All residents have now consented. The repair decision is **finalized**: LiftCo Express will proceed with the emergency Lift B motor controller replacement at a total cost of RM 4,800.00. The audit chain has been sealed.",
      metadata: { scenarioComplete: true },
    },
    done: true,
  },
  // 10b — Rejection alternative (index 10, used when user rejects)
  {
    message: {
      id: 10,
      type: "message",
      sender: "Penghulu",
      role: "penghulu",
      timestamp: t0 + 75,
      content:
        "**Human approval was rejected.** Resident A's expenditure of RM 1,600.00 has been declined. The emergency repair decision has been **escalated to the full committee** for renegotiation. The vendor selection and cost split will be revisited in the next Balai session.",
      metadata: { scenarioComplete: true },
    },
    done: true,
  },
];

/** Index of the step that triggers the approval gate */
export const APPROVAL_STEP_INDEX = 9;
/** Index of the approve-finalization message */
export const FINALIZE_APPROVED_INDEX = 10;
/** Index of the reject-finalization message */
export const FINALIZE_REJECTED_INDEX = 11;

// ── Audit Trail Fixtures ──

export interface DemoAuditEntry {
  id: string;
  ts: string;
  actor: string;
  type: string;
  payload: Record<string, unknown>;
  hash: string;
}

const auditBase = new Date(t0 * 1000).toISOString();

function auditTime(offsetSec: number): string {
  return new Date((t0 + offsetSec) * 1000).toISOString();
}

export const DEMO_AUDIT_ENTRIES: DemoAuditEntry[] = [
  {
    id: "da-001",
    ts: auditTime(0),
    actor: "Penghulu",
    type: "room_opened",
    payload: { scenario: "Emergency Lift Repair", building: "Taman Gotong-Royong Residences" },
    hash: "a1b2c3d4e5f6...",
  },
  {
    id: "da-002",
    ts: auditTime(8),
    actor: "OpsAgent",
    type: "issue_reported",
    payload: { asset: "Lift B", severity: "critical", safety_risk: true },
    hash: "b2c3d4e5f6a7...",
  },
  {
    id: "da-003",
    ts: auditTime(18),
    actor: "LiftCo Express",
    type: "quote_submitted",
    payload: { price: 4800, eta_days: 1, warranty_months: 6 },
    hash: "c3d4e5f6a7b8...",
  },
  {
    id: "da-004",
    ts: auditTime(28),
    actor: "RapidLift Solutions",
    type: "quote_submitted",
    payload: { price: 4250, eta_days: 2, warranty_months: 3 },
    hash: "d4e5f6a7b8c9...",
  },
  {
    id: "da-005",
    ts: auditTime(40),
    actor: "CommitteeAgent",
    type: "recommendation_given",
    payload: { recommended_vendor: "LiftCo Express", reason: "faster completion, guaranteed parts, longer warranty" },
    hash: "e5f6a7b8c9d0...",
  },
  {
    id: "da-006",
    ts: auditTime(55),
    actor: "Penghulu",
    type: "cost_split_presented",
    payload: {
      vendor: "LiftCo Express",
      total_cost: 4800,
      shares: [
        { name: "Resident A", amount: 1600, exceeds_cap: true },
        { name: "Resident B", amount: 1200, exceeds_cap: false },
        { name: "Resident C", amount: 1000, exceeds_cap: false },
        { name: "Resident D", amount: 1000, exceeds_cap: false },
      ],
      flagged: ["Resident A"],
    },
    hash: "f6a7b8c9d0e1...",
  },
  {
    id: "da-007",
    ts: auditTime(65),
    actor: "Penghulu",
    type: "human_approval_requested",
    payload: { resident: "Resident A", amount: 1600, cap: 1200 },
    hash: "a7b8c9d0e1f2...",
  },
  {
    id: "da-008",
    ts: auditTime(75),
    actor: "Human",
    type: "human_approval_response",
    payload: { approved: true, amount: 1600 },
    hash: "b8c9d0e1f2a3...",
  },
  {
    id: "da-009",
    ts: auditTime(78),
    actor: "Penghulu",
    type: "decision_finalized",
    payload: {
      vendor: "LiftCo Express",
      total_cost: 4800,
      approved_by: "Human",
      all_consents: true,
    },
    hash: "c9d0e1f2a3b4...",
  },
  {
    id: "da-010",
    ts: auditTime(80),
    actor: "System",
    type: "audit_chain_sealed",
    payload: { entries: 10, chain_valid: true },
    hash: "d0e1f2a3b4c5...",
  },
];
