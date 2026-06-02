"use client";

import { PieChart } from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomProvider";
import StatusBadge from "./StatusBadge";

export default function CostSplitCard() {
  const { splitResult } = useBalaiRoom();
  if (!splitResult) return null;

  return (
    <div className="p-4 border-b border-[var(--border)]">
      <div className="flex items-center gap-2 mb-3">
        <PieChart className="w-4 h-4 text-[var(--primary)]" />
        <h3 className="text-sm font-semibold">Fair Cost Split</h3>
      </div>

      <div className="glass rounded-xl p-3 mb-3">
        <p className="text-xs text-[var(--muted-foreground)] mb-1">Total Cost</p>
        <p className="text-xl font-bold tabular-nums text-[var(--primary)]">
          RM {splitResult.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </p>
      </div>

      <div className="space-y-2">
        {splitResult.shares.map((s) => (
          <div
            key={s.name}
            className={`rounded-lg p-3 border ${
              s.exceedsCap
                ? "border-[rgba(220,38,38,0.3)] bg-[rgba(220,38,38,0.05)]"
                : "border-[var(--border)] bg-[var(--card-elevated)]"
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium">{s.name}</span>
              <StatusBadge variant={s.exceedsCap ? "over" : "ok"} size="xs">
                {s.exceedsCap ? "Exceeds Cap" : "Within Cap"}
              </StatusBadge>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">{s.unitPct}% share</span>
              <span className="font-semibold tabular-nums">
                RM {s.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
            {/* Bar */}
            <div className="mt-2 h-1.5 rounded-full bg-[var(--secondary)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  s.exceedsCap ? "bg-red-500" : "bg-[var(--resident)]"
                }`}
                style={{ width: `${Math.min((s.amount / s.cap) * 100, 100)}%` }}
              />
            </div>
            <div className="flex justify-between mt-1 text-[10px] text-[var(--muted-foreground)]">
              <span>RM 0</span>
              <span>Cap: RM {s.cap.toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
