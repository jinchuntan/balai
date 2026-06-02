"use client";

import { ShieldAlert } from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomProvider";

export default function ApprovalGate() {
  const { pendingApproval, approving, handleApproval } = useBalaiRoom();
  if (!pendingApproval) return null;

  return (
    <div className="p-4 border-b border-[var(--border)]">
      <div className="rounded-xl border-2 animate-border-glow bg-[rgba(234,179,8,0.05)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-full bg-[rgba(234,179,8,0.2)] flex items-center justify-center">
            <ShieldAlert className="w-4 h-4 text-[#fde047]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#fde047]">Human Approval Required</h3>
            <p className="text-[10px] text-[var(--muted-foreground)]">
              Workflow paused — awaiting decision
            </p>
          </div>
        </div>

        <div className="glass rounded-lg p-3 mb-3 space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-[var(--muted-foreground)]">Resident</span>
            <span className="font-medium">{pendingApproval.residentName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[var(--muted-foreground)]">Amount</span>
            <span className="font-bold text-[var(--primary)]">{pendingApproval.amount}</span>
          </div>
          {pendingApproval.description && (
            <p className="text-xs text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]">
              {pendingApproval.description}
            </p>
          )}
        </div>

        <p className="text-xs text-[var(--muted-foreground)] mb-3">
          This resident&apos;s mandate cap is exceeded. Balai pauses the workflow until a human
          decision is made.
        </p>

        <div className="flex gap-3">
          <button
            onClick={() => handleApproval(true)}
            disabled={approving}
            className="flex-1 px-4 py-3 text-sm font-semibold rounded-lg bg-[rgba(34,197,94,0.2)] text-[#86efac] border border-[rgba(34,197,94,0.3)] hover:bg-[rgba(34,197,94,0.3)] active:bg-[rgba(34,197,94,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors touch-manipulation"
          >
            {approving ? "Submitting..." : "Approve"}
          </button>
          <button
            onClick={() => handleApproval(false)}
            disabled={approving}
            className="flex-1 px-4 py-3 text-sm font-semibold rounded-lg bg-[rgba(220,38,38,0.2)] text-[#fca5a5] border border-[rgba(220,38,38,0.3)] hover:bg-[rgba(220,38,38,0.3)] active:bg-[rgba(220,38,38,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors touch-manipulation"
          >
            {approving ? "Submitting..." : "Reject"}
          </button>
        </div>
      </div>
    </div>
  );
}
