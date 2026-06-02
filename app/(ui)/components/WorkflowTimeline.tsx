"use client";

import { Check, Lock } from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomProvider";
import { WORKFLOW_PHASES } from "./constants";

export default function WorkflowTimeline() {
  const { currentPhase } = useBalaiRoom();

  const currentIdx = WORKFLOW_PHASES.findIndex((p) => p.phase === currentPhase);

  return (
    <div className="p-4 border-t border-[var(--border)]">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-3">
        Workflow Progress
      </h3>
      <div className="space-y-0">
        {WORKFLOW_PHASES.map((wp, i) => {
          const isCompleted = i < currentIdx;
          const isCurrent = i === currentIdx;
          const isFuture = i > currentIdx;
          const isLast = i === WORKFLOW_PHASES.length - 1;

          return (
            <div key={wp.phase} className="flex gap-3">
              {/* Line + node */}
              <div className="flex flex-col items-center">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ${
                    isCompleted
                      ? "border-[var(--resident)] bg-[rgba(34,197,94,0.2)]"
                      : isCurrent
                        ? "border-[var(--primary)] bg-[rgba(212,168,71,0.2)] shadow-[0_0_12px_rgba(212,168,71,0.3)]"
                        : "border-[var(--border)] bg-transparent"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-3 h-3 text-[var(--resident)]" />
                  ) : isLast && isCurrent ? (
                    <Lock className="w-3 h-3 text-[var(--primary)]" />
                  ) : isCurrent ? (
                    <div className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse-slow" />
                  ) : null}
                </div>
                {!isLast && (
                  <div
                    className={`w-px flex-1 min-h-[16px] transition-colors duration-300 ${
                      isCompleted
                        ? "bg-[var(--resident)]"
                        : isCurrent
                          ? "bg-[var(--primary)]"
                          : "bg-[var(--border)]"
                    }`}
                  />
                )}
              </div>

              {/* Label */}
              <p
                className={`text-xs pb-3 pt-1 transition-colors duration-300 ${
                  isCompleted
                    ? "text-[var(--foreground)]"
                    : isCurrent
                      ? "text-[var(--primary)] font-semibold"
                      : isFuture
                        ? "text-[var(--muted-foreground)] opacity-50"
                        : "text-[var(--muted-foreground)]"
                }`}
              >
                {wp.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
