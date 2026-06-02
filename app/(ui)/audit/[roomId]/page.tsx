"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";

interface AuditEntry {
  id: string;
  ts: string;
  actor: string;
  type: string;
  payload: Record<string, unknown>;
  hash: string;
}

export default function AuditViewer() {
  const params = useParams();
  const roomId = params.roomId as string;
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [chainReason, setChainReason] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAudit() {
      try {
        const res = await fetch(`/api/audit/${roomId}`);
        const data = await res.json();
        setEntries(data.entries ?? []);
        setChainValid(data.chainValid);
        setChainReason(data.chainReason ?? "");
      } catch (error) {
        console.error("Failed to fetch audit:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchAudit();
  }, [roomId]);

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <p className="text-[var(--muted-foreground)]">
          Loading audit trail...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      {/* Header */}
      <header className="border-b px-4 sm:px-6 py-3 sm:py-4 bg-[var(--card)] sticky top-0 z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold truncate">
              Audit Trail
            </h1>
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)] truncate">
              Room: {roomId.slice(0, 8)}...
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span
              className={`text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-1 rounded-full whitespace-nowrap ${
                chainValid
                  ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                  : chainValid === false
                    ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
              }`}
            >
              {chainValid
                ? "VERIFIED"
                : chainValid === false
                  ? "BROKEN"
                  : "UNKNOWN"}
            </span>
            <a
              href="/"
              className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 hover:underline active:opacity-70 touch-manipulation whitespace-nowrap"
            >
              &larr; Back
            </a>
          </div>
        </div>
        {chainValid === false && (
          <p className="text-xs sm:text-sm text-red-600 dark:text-red-400 mt-2">
            Chain integrity issue: {chainReason}
          </p>
        )}
      </header>

      {/* Timeline */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mb-3 sm:mb-4">
          {entries.length} entries in audit chain
        </p>

        <div className="space-y-0">
          {entries.map((entry, i) => (
            <div key={entry.id} className="flex gap-3 sm:gap-4">
              {/* Timeline line */}
              <div className="flex flex-col items-center shrink-0">
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[var(--primary)] mt-1.5" />
                {i < entries.length - 1 && (
                  <div className="w-px flex-1 bg-[var(--border)]" />
                )}
              </div>

              {/* Entry */}
              <div className="pb-4 flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                  <span className="font-medium text-xs sm:text-sm">
                    {entry.actor}
                  </span>
                  <span className="text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.5 rounded bg-[var(--secondary)] font-mono truncate max-w-[140px] sm:max-w-none">
                    {entry.type}
                  </span>
                  <span className="text-[10px] sm:text-xs text-[var(--muted-foreground)]">
                    {new Date(entry.ts).toLocaleTimeString()}
                  </span>
                </div>
                {Object.keys(entry.payload).length > 0 && (
                  <pre className="mt-1 text-[10px] sm:text-xs bg-[var(--secondary)] rounded p-2 overflow-x-auto max-h-40 overscroll-contain">
                    {JSON.stringify(entry.payload, null, 2)}
                  </pre>
                )}
                <p className="text-[10px] sm:text-xs text-[var(--muted-foreground)] mt-1 font-mono truncate">
                  hash: {entry.hash}
                </p>
              </div>
            </div>
          ))}
        </div>

        {entries.length === 0 && (
          <p className="text-center text-[var(--muted-foreground)] py-12 text-sm">
            No audit entries found for this room.
          </p>
        )}

        {/* Safe area spacer for mobile */}
        <div className="h-[env(safe-area-inset-bottom,0px)]" />
      </div>
    </div>
  );
}
