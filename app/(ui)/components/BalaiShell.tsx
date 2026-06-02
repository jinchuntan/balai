"use client";

import { Radio } from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomProvider";
import AgentRoster from "./AgentRoster";
import WorkflowTimeline from "./WorkflowTimeline";
import ConversationStream from "./ConversationStream";
import DecisionPanel from "./DecisionPanel";
import StatusBadge from "./StatusBadge";

export default function BalaiShell() {
  const { status, mobileTab, setMobileTab, handleStart, starting, pendingApproval } =
    useBalaiRoom();

  return (
    <div className="h-dvh flex flex-col">
      {/* Header */}
      <header className="border-b border-[var(--border)] px-4 sm:px-6 py-3 flex items-center justify-between bg-[var(--card)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-lg font-bold bg-gradient-to-r from-[var(--primary)] to-amber-400 bg-clip-text text-transparent">
            Balai
          </h1>
          {status !== "idle" && (
            <StatusBadge
              variant={status}
              size="xs"
              pulse={status === "running"}
            >
              {status === "running" ? "LIVE" : status === "paused" ? "PAUSED" : "DONE"}
            </StatusBadge>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {status === "running" && (
            <span className="hidden sm:flex items-center gap-1.5 text-[10px] text-[var(--muted-foreground)]">
              <Radio className="w-3 h-3 text-red-400 animate-pulse" />
              Live Agent Room
            </span>
          )}
          <button
            onClick={handleStart}
            disabled={starting || status === "running"}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity touch-manipulation"
          >
            {starting ? "Starting..." : status === "idle" ? "Start" : "Restart"}
          </button>
        </div>
      </header>

      {/* Coordination bar */}
      {status === "running" && (
        <div
          className="h-0.5 animate-gradient-shift"
          style={{
            background: "linear-gradient(90deg, var(--penghulu), var(--ops), var(--committee), var(--resident), var(--contractor), var(--penghulu))",
            backgroundSize: "200% 100%",
          }}
        />
      )}

      {/* Mobile tab bar */}
      <div className="lg:hidden border-b border-[var(--border)] bg-[var(--card)] flex shrink-0">
        {(["room", "decision", "audit"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 py-2.5 text-xs font-medium text-center touch-manipulation transition-colors relative capitalize ${
              mobileTab === tab
                ? "border-b-2 border-[var(--primary)] text-[var(--foreground)]"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            {tab === "room" ? "Room" : tab === "decision" ? "Decision" : "Progress"}
            {tab === "decision" && pendingApproval && (
              <span className="absolute top-1.5 right-[calc(50%-20px)] w-2 h-2 bg-amber-400 rounded-full animate-pulse" />
            )}
          </button>
        ))}
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left panel — desktop only */}
        <aside className="hidden lg:flex lg:w-[280px] lg:flex-col lg:border-r border-[var(--border)] bg-[var(--card)] overflow-y-auto overscroll-contain">
          <AgentRoster />
          <WorkflowTimeline />
        </aside>

        {/* Center — Conversation */}
        <main
          className={`flex-1 flex flex-col overflow-hidden min-h-0 ${
            mobileTab !== "room" ? "hidden lg:flex" : "flex"
          }`}
        >
          <ConversationStream />
        </main>

        {/* Right panel */}
        <aside
          className={`lg:w-[380px] lg:shrink-0 lg:border-l border-[var(--border)] bg-[var(--card)] overflow-hidden ${
            mobileTab === "decision" ? "flex flex-col flex-1" : "hidden lg:block"
          }`}
        >
          <DecisionPanel />
        </aside>

        {/* Audit/Progress tab (mobile only) */}
        <div
          className={`flex-1 overflow-y-auto overscroll-contain ${
            mobileTab === "audit" ? "block lg:hidden" : "hidden"
          }`}
        >
          <div className="p-4">
            <WorkflowTimeline />
            <AgentRoster />
          </div>
        </div>
      </div>
    </div>
  );
}
