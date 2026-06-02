"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Lock, ArrowLeft, Check, AlertTriangle, ChevronDown } from "lucide-react";
import StatusBadge from "../../components/StatusBadge";

interface AuditEntry {
  id: string;
  ts: string;
  actor: string;
  type: string;
  payload: Record<string, unknown>;
  hash: string;
}

const ACTOR_COLORS: Record<string, string> = {
  Penghulu: "var(--penghulu)",
  OpsAgent: "var(--ops)",
  CommitteeAgent: "var(--committee)",
  System: "var(--muted-foreground)",
};

function getActorColor(actor: string): string {
  if (ACTOR_COLORS[actor]) return ACTOR_COLORS[actor];
  if (actor.startsWith("Resident")) return "var(--resident)";
  if (actor.includes("Lift") || actor.includes("Rapid")) return "var(--contractor)";
  return "var(--muted-foreground)";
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
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl glass flex items-center justify-center mx-auto mb-3 animate-pulse-slow">
            <Lock className="w-5 h-5 text-[var(--primary)]" />
          </div>
          <p className="text-sm text-[var(--muted-foreground)]">Loading audit trail...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      {/* Header */}
      <header className="border-b border-[var(--border)] px-4 sm:px-6 py-4 bg-[var(--card)] sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              className="flex items-center gap-1 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors touch-manipulation shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </a>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--primary)] shrink-0" />
                <h1 className="text-lg font-bold truncate">Audit Trail</h1>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] font-mono truncate">
                {roomId.slice(0, 12)}...
              </p>
            </div>
          </div>
          <StatusBadge
            variant={chainValid ? "verified" : chainValid === false ? "broken" : "idle"}
            pulse={chainValid === true}
          >
            {chainValid ? (
              <>
                <Check className="w-3 h-3" />
                VERIFIED
              </>
            ) : chainValid === false ? (
              <>
                <AlertTriangle className="w-3 h-3" />
                BROKEN
              </>
            ) : (
              "UNKNOWN"
            )}
          </StatusBadge>
        </div>
        {chainValid === false && (
          <p className="max-w-4xl mx-auto text-xs text-[#fca5a5] mt-2">
            Chain integrity issue: {chainReason}
          </p>
        )}
      </header>

      {/* Timeline */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        <p className="text-xs text-[var(--muted-foreground)] mb-4">
          {entries.length} entries in audit chain
        </p>

        <div className="space-y-0">
          {entries.map((entry, i) => {
            const color = getActorColor(entry.actor);
            const hasPayload = Object.keys(entry.payload).length > 0;

            return (
              <div key={entry.id} className="flex gap-4 animate-fade-in">
                {/* Timeline */}
                <div className="flex flex-col items-center shrink-0">
                  <div
                    className="w-3 h-3 rounded-full mt-1.5 border-2"
                    style={{
                      borderColor: color,
                      backgroundColor: `color-mix(in srgb, ${color} 30%, transparent)`,
                    }}
                  />
                  {i < entries.length - 1 && (
                    <div
                      className="w-px flex-1"
                      style={{ backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)` }}
                    />
                  )}
                </div>

                {/* Entry */}
                <div className="pb-5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-medium" style={{ color }}>
                      {entry.actor}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--secondary)] font-mono">
                      {entry.type}
                    </span>
                    <span className="text-[10px] text-[var(--muted-foreground)] ml-auto">
                      {new Date(entry.ts).toLocaleTimeString()}
                    </span>
                  </div>

                  {hasPayload && (
                    <details className="group mt-1">
                      <summary className="text-[10px] text-[var(--muted-foreground)] cursor-pointer hover:text-[var(--foreground)] transition-colors flex items-center gap-1">
                        <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" />
                        View payload
                      </summary>
                      <pre className="mt-1.5 text-[10px] sm:text-xs bg-[var(--secondary)] rounded-lg p-3 overflow-x-auto max-h-40 overscroll-contain font-mono">
                        {JSON.stringify(entry.payload, null, 2)}
                      </pre>
                    </details>
                  )}

                  <p className="text-[10px] text-[var(--muted-foreground)] mt-1 font-mono truncate opacity-60">
                    {entry.hash}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {entries.length === 0 && (
          <div className="text-center py-16">
            <div className="w-12 h-12 rounded-xl glass flex items-center justify-center mx-auto mb-3">
              <Lock className="w-5 h-5 text-[var(--muted-foreground)]" />
            </div>
            <p className="text-sm text-[var(--muted-foreground)]">
              No audit entries found for this room.
            </p>
          </div>
        )}

        <div className="h-[env(safe-area-inset-bottom,0px)]" />
      </div>
    </div>
  );
}
