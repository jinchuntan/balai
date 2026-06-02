"use client";

import {
  MessageSquare,
  Users,
  DollarSign,
  ShieldCheck,
  Lock,
  AlertTriangle,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useBalaiRoom } from "./BalaiRoomContext";
import MetricCard from "./MetricCard";
import ApprovalGate from "./ApprovalGate";
import CostSplitCard from "./CostSplitCard";
import StatusBadge from "./StatusBadge";

export default function DecisionPanel() {
  const { roomId, messages, splitResult, pendingApproval, status } = useBalaiRoom();
  const pathname = usePathname();
  const isDemo = pathname.startsWith("/demo");

  const uniqueAgents = new Set(messages.map((m) => m.sender)).size;
  const totalCost = splitResult
    ? `RM ${splitResult.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
    : "--";

  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      {/* Scenario Card */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="glass rounded-xl p-4">
          <div className="flex items-start justify-between mb-2">
            <h3 className="text-sm font-bold">Emergency Lift Repair</h3>
            <StatusBadge variant="over" size="xs">
              <AlertTriangle className="w-3 h-3" />
              Critical
            </StatusBadge>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            Lift #2 requires emergency motor replacement. Agents coordinate vendor selection,
            cost allocation, and resident approvals.
          </p>
          {roomId && (
            <p className="text-[10px] text-[var(--muted-foreground)] mt-2 font-mono">
              Room: {roomId.slice(0, 8)}...
            </p>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="grid grid-cols-2 gap-2">
          <MetricCard
            label="Messages"
            value={messages.length}
            icon={<MessageSquare className="w-3 h-3" />}
          />
          <MetricCard
            label="Agents"
            value={uniqueAgents || "--"}
            icon={<Users className="w-3 h-3" />}
          />
          <MetricCard
            label="Total Cost"
            value={totalCost}
            icon={<DollarSign className="w-3 h-3" />}
          />
          <MetricCard
            label="Approvals"
            value={pendingApproval ? "1 Pending" : "0"}
            icon={<ShieldCheck className="w-3 h-3" />}
          />
        </div>
      </div>

      {/* Approval Gate */}
      <ApprovalGate />

      {/* Cost Split */}
      <CostSplitCard />

      {/* Audit Link */}
      {status === "done" && roomId && (
        <div className="p-4">
          <a
            href={isDemo ? "/demo/audit" : `/audit/${roomId}`}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl glass text-sm font-medium text-[var(--primary)] hover:bg-[rgba(212,168,71,0.1)] transition-colors touch-manipulation"
          >
            <Lock className="w-4 h-4" />
            View Sealed Audit Trail
          </a>
        </div>
      )}

      {/* Safe area spacer */}
      <div className="h-[env(safe-area-inset-bottom,0px)] lg:hidden" />
    </div>
  );
}
