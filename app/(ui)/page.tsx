"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface RoomEvent {
  id: number;
  type: string;
  sender: string;
  content: string;
  role: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

interface ApprovalInfo {
  approvalId: string;
  residentName: string;
  amount: string;
  description: string;
}

interface SplitShare {
  name: string;
  unitPct: number;
  amount: number;
  cap: number;
  exceedsCap: boolean;
}

type MobileTab = "chat" | "info";

const ROLE_COLORS: Record<string, string> = {
  penghulu: "border-l-purple-500 bg-purple-50 dark:bg-purple-950/30",
  ops: "border-l-yellow-500 bg-yellow-50 dark:bg-yellow-950/30",
  committee: "border-l-cyan-500 bg-cyan-50 dark:bg-cyan-950/30",
  resident: "border-l-green-500 bg-green-50 dark:bg-green-950/30",
  contractor: "border-l-blue-500 bg-blue-50 dark:bg-blue-950/30",
  system: "border-l-gray-500 bg-gray-50 dark:bg-gray-950/30",
};

const ROLE_BADGE_COLORS: Record<string, string> = {
  penghulu:
    "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  ops: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  committee:
    "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  resident:
    "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  contractor:
    "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  system:
    "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

export default function BalaiRoom() {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomEvent[]>([]);
  const [splitResult, setSplitResult] = useState<{
    totalCost: number;
    shares: SplitShare[];
  } | null>(null);
  const [pendingApproval, setPendingApproval] =
    useState<ApprovalInfo | null>(null);
  const [status, setStatus] = useState<
    "idle" | "running" | "paused" | "done"
  >("idle");
  const [starting, setStarting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Switch to info tab on mobile when approval arrives
  useEffect(() => {
    if (pendingApproval) {
      setMobileTab("info");
    }
  }, [pendingApproval]);

  // SSE connection
  const connectSSE = useCallback((id: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(`/api/rooms/${id}/stream`);
    eventSourceRef.current = es;

    es.addEventListener("message", (e) => {
      try {
        const event: RoomEvent = JSON.parse(e.data);

        if (event.type === "message") {
          setMessages((prev) => {
            if (prev.some((m) => m.id === event.id)) return prev;
            return [...prev, event];
          });

          if (event.metadata && "splitResult" in event.metadata) {
            const sr = event.metadata.splitResult as {
              totalCost: number;
              shares: SplitShare[];
            };
            setSplitResult(sr);
          }

          if (event.metadata && "scenarioComplete" in event.metadata) {
            setStatus("done");
          }
        } else if (event.type === "approval_required") {
          const info: ApprovalInfo = JSON.parse(event.content);
          setPendingApproval(info);
          setStatus("paused");
        } else if (event.type === "approval_resolved") {
          setPendingApproval(null);
          setStatus("running");
        }
      } catch {
        // Ignore parse errors
      }
    });

    es.onerror = () => {
      // EventSource auto-reconnects
    };

    return () => es.close();
  }, []);

  // Start scenario
  const handleStart = async () => {
    setStarting(true);
    setMessages([]);
    setSplitResult(null);
    setPendingApproval(null);
    setMobileTab("chat");

    try {
      const res = await fetch("/api/scenarios/broken-lift/start", {
        method: "POST",
      });
      const data = await res.json();

      if (data.roomId) {
        setRoomId(data.roomId);
        setStatus("running");
        connectSSE(data.roomId);
      }
    } catch (error) {
      console.error("Failed to start scenario:", error);
    } finally {
      setStarting(false);
    }
  };

  // Handle approval
  const handleApproval = async (approved: boolean) => {
    if (!pendingApproval) return;
    setApproving(true);

    try {
      await fetch(`/api/approvals/${pendingApproval.approvalId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved }),
      });
      setPendingApproval(null);
      setStatus("running");
      setMobileTab("chat");
    } catch (error) {
      console.error("Failed to submit approval:", error);
    } finally {
      setApproving(false);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  // Tick recovery — replaces Vercel cron as safety net
  useEffect(() => {
    if (!roomId || (status !== "running" && status !== "paused")) return;

    const interval = setInterval(async () => {
      if (status === "running") {
        try {
          await fetch(`/api/rooms/${roomId}/tick`, { method: "POST" });
        } catch {
          // Best-effort recovery, ignore errors
        }
      }
    }, 15_000);

    return () => clearInterval(interval);
  }, [roomId, status]);

  const hasSideContent =
    pendingApproval || splitResult || roomId || status !== "idle";

  return (
    <div className="h-dvh flex flex-col">
      {/* ── Header ── */}
      <header className="border-b px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between bg-[var(--card)] shrink-0">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold truncate">
            Balai
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted-foreground)] hidden sm:block">
            Agentic Meeting Hall
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {status !== "idle" && (
            <span
              className={`text-[10px] sm:text-xs font-medium px-2 py-1 rounded-full ${
                status === "running"
                  ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                  : status === "paused"
                    ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
              }`}
            >
              {status.toUpperCase()}
            </span>
          )}
          <button
            onClick={handleStart}
            disabled={starting || status === "running"}
            className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
          >
            {starting
              ? "Starting..."
              : status === "idle"
                ? "Start Scenario"
                : "Restart"}
          </button>
        </div>
      </header>

      {/* ── Mobile tab bar (below lg breakpoint) ── */}
      <div className="lg:hidden border-b bg-[var(--card)] flex shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`flex-1 py-2.5 text-sm font-medium text-center touch-manipulation transition-colors ${
            mobileTab === "chat"
              ? "border-b-2 border-[var(--primary)] text-[var(--foreground)]"
              : "text-[var(--muted-foreground)]"
          }`}
        >
          Chat
          {messages.length > 0 && (
            <span className="ml-1.5 text-xs bg-[var(--secondary)] px-1.5 py-0.5 rounded-full">
              {messages.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("info")}
          className={`flex-1 py-2.5 text-sm font-medium text-center touch-manipulation transition-colors relative ${
            mobileTab === "info"
              ? "border-b-2 border-[var(--primary)] text-[var(--foreground)]"
              : "text-[var(--muted-foreground)]"
          }`}
        >
          Info
          {pendingApproval && (
            <span className="absolute top-1.5 right-[calc(50%-24px)] w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
          )}
        </button>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Chat panel — always visible on desktop, tab-controlled on mobile */}
        <div
          className={`flex-1 flex flex-col overflow-hidden min-h-0 ${
            mobileTab !== "chat" ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 sm:space-y-3 overscroll-contain">
            {messages.length === 0 && (
              <div className="flex items-center justify-center h-full text-[var(--muted-foreground)]">
                <div className="text-center px-4">
                  <p className="text-base sm:text-lg font-medium">
                    Emergency Lift Repair
                  </p>
                  <p className="text-xs sm:text-sm mt-1">
                    Click &quot;Start Scenario&quot; to begin the Balai
                    session
                  </p>
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`border-l-4 rounded-md p-2.5 sm:p-3 ${ROLE_COLORS[msg.role] ?? ROLE_COLORS.system}`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 mb-1 flex-wrap">
                  <span
                    className={`text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full ${ROLE_BADGE_COLORS[msg.role] ?? ROLE_BADGE_COLORS.system}`}
                  >
                    {msg.sender}
                  </span>
                  <span className="text-[10px] sm:text-xs text-[var(--muted-foreground)]">
                    {new Date(msg.timestamp * 1000).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed break-words">
                  {formatContent(msg.content)}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Side panel — always visible on desktop, tab-controlled on mobile */}
        <div
          className={`lg:w-96 lg:shrink-0 lg:border-l bg-[var(--card)] overflow-y-auto overscroll-contain ${
            mobileTab !== "info" ? "hidden lg:block" : "block flex-1"
          }`}
        >
          {/* Approval gate — sticky on mobile when visible */}
          {pendingApproval && (
            <div className="p-3 sm:p-4 border-b sticky top-0 bg-[var(--card)] z-10">
              <h3 className="font-semibold text-xs sm:text-sm mb-2 text-yellow-700 dark:text-yellow-300">
                HUMAN APPROVAL REQUIRED
              </h3>
              <div className="bg-yellow-50 dark:bg-yellow-950/50 rounded-md p-3 text-xs sm:text-sm space-y-2">
                <p>
                  <span className="font-medium">Resident:</span>{" "}
                  {pendingApproval.residentName}
                </p>
                <p>
                  <span className="font-medium">Amount:</span>{" "}
                  {pendingApproval.amount}
                </p>
                <p className="text-[10px] sm:text-xs text-[var(--muted-foreground)]">
                  {pendingApproval.description}
                </p>
                <div className="flex gap-2 sm:gap-3 mt-3">
                  <button
                    onClick={() => handleApproval(true)}
                    disabled={approving}
                    className="flex-1 px-3 py-2.5 sm:py-2 text-sm font-medium rounded-md bg-green-600 text-white hover:bg-green-700 active:bg-green-800 disabled:opacity-50 touch-manipulation"
                  >
                    {approving ? "..." : "Approve"}
                  </button>
                  <button
                    onClick={() => handleApproval(false)}
                    disabled={approving}
                    className="flex-1 px-3 py-2.5 sm:py-2 text-sm font-medium rounded-md bg-red-600 text-white hover:bg-red-700 active:bg-red-800 disabled:opacity-50 touch-manipulation"
                  >
                    {approving ? "..." : "Reject"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cost split table */}
          {splitResult && (
            <div className="p-3 sm:p-4 border-b">
              <h3 className="font-semibold text-xs sm:text-sm mb-2">
                Fair Cost Split
              </h3>
              <p className="text-[10px] sm:text-xs text-[var(--muted-foreground)] mb-2">
                Total: RM{" "}
                {splitResult.totalCost.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}
              </p>
              <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0">
                <table className="w-full text-[10px] sm:text-xs min-w-[320px]">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-1.5 pr-2">Resident</th>
                      <th className="text-right py-1.5 px-1 sm:px-2">
                        Share
                      </th>
                      <th className="text-right py-1.5 px-1 sm:px-2">
                        Amount
                      </th>
                      <th className="text-right py-1.5 px-1 sm:px-2">
                        Cap
                      </th>
                      <th className="text-center py-1.5 pl-1 sm:pl-2">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {splitResult.shares.map((s) => (
                      <tr
                        key={s.name}
                        className={`border-b ${s.exceedsCap ? "bg-red-50 dark:bg-red-950/30" : ""}`}
                      >
                        <td className="py-2 pr-2 font-medium whitespace-nowrap">
                          {s.name}
                        </td>
                        <td className="py-2 px-1 sm:px-2 text-right tabular-nums">
                          {s.unitPct}%
                        </td>
                        <td className="py-2 px-1 sm:px-2 text-right tabular-nums">
                          {s.amount.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2 px-1 sm:px-2 text-right tabular-nums">
                          {s.cap.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2 pl-1 sm:pl-2 text-center">
                          {s.exceedsCap ? (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              OVER
                            </span>
                          ) : (
                            <span className="text-green-600 dark:text-green-400">
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Room info */}
          {roomId && (
            <div className="p-3 sm:p-4 border-b">
              <h3 className="font-semibold text-xs sm:text-sm mb-2">
                Room Info
              </h3>
              <div className="text-[10px] sm:text-xs space-y-1.5 text-[var(--muted-foreground)]">
                <p>
                  <span className="font-medium text-[var(--foreground)]">
                    Room ID:
                  </span>{" "}
                  {roomId.slice(0, 8)}...
                </p>
                <p>
                  <span className="font-medium text-[var(--foreground)]">
                    Scenario:
                  </span>{" "}
                  Emergency Lift Repair
                </p>
                <p>
                  <span className="font-medium text-[var(--foreground)]">
                    Messages:
                  </span>{" "}
                  {messages.length}
                </p>
                {status === "done" && roomId && (
                  <a
                    href={`/audit/${roomId}`}
                    className="block mt-2 py-2 text-center sm:text-left text-blue-600 dark:text-blue-400 hover:underline active:opacity-70 touch-manipulation"
                  >
                    View Audit Trail &rarr;
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="p-3 sm:p-4">
            <h3 className="font-semibold text-xs sm:text-sm mb-2">
              Agents
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 sm:gap-1 text-[10px] sm:text-xs">
              {(
                [
                  ["Penghulu", "penghulu", "Neutral arbiter"],
                  ["OpsAgent", "ops", "Operations"],
                  ["Committee", "committee", "Governance"],
                  ["Residents", "resident", "Owners"],
                  ["Contractors", "contractor", "Vendors"],
                ] as const
              ).map(([name, role, desc]) => (
                <div key={role} className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full inline-block shrink-0 ${
                      role === "penghulu"
                        ? "bg-purple-500"
                        : role === "ops"
                          ? "bg-yellow-500"
                          : role === "committee"
                            ? "bg-cyan-500"
                            : role === "resident"
                              ? "bg-green-500"
                              : "bg-blue-500"
                    }`}
                  />
                  <span className="font-medium">{name}</span>
                  <span className="text-[var(--muted-foreground)] hidden sm:inline">
                    &mdash; {desc}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Spacer for mobile so content isn't hidden behind safe area */}
          <div className="h-[env(safe-area-inset-bottom,0px)] lg:hidden" />
        </div>
      </div>
    </div>
  );
}

/** Simple markdown-like formatting for message content */
function formatContent(content: string): React.ReactNode {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}
