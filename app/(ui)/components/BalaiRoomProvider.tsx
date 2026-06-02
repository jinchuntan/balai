"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import type {
  BalaiRoomContextValue,
  RoomEvent,
  ApprovalInfo,
  SplitResult,
  SplitShare,
  MobileTab,
  RoomStatus,
} from "./types";
import { inferPhase } from "./utils";

const BalaiRoomContext = createContext<BalaiRoomContextValue | null>(null);

export function useBalaiRoom(): BalaiRoomContextValue {
  const ctx = useContext(BalaiRoomContext);
  if (!ctx) throw new Error("useBalaiRoom must be used within BalaiRoomProvider");
  return ctx;
}

export function BalaiRoomProvider({ children }: { children: React.ReactNode }) {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomEvent[]>([]);
  const [splitResult, setSplitResult] = useState<SplitResult | null>(null);
  const [pendingApproval, setPendingApproval] = useState<ApprovalInfo | null>(null);
  const [status, setStatus] = useState<RoomStatus>("idle");
  const [starting, setStarting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("room");
  const eventSourceRef = useRef<EventSource | null>(null);

  // Mobile tab auto-switch on approval
  useEffect(() => {
    if (pendingApproval) setMobileTab("decision");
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
  const handleStart = useCallback(async () => {
    setStarting(true);
    setMessages([]);
    setSplitResult(null);
    setPendingApproval(null);
    setMobileTab("room");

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
  }, [connectSSE]);

  // Handle approval
  const handleApproval = useCallback(
    async (approved: boolean) => {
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
        setMobileTab("room");
      } catch (error) {
        console.error("Failed to submit approval:", error);
      } finally {
        setApproving(false);
      }
    },
    [pendingApproval],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  // Tick recovery
  useEffect(() => {
    if (!roomId || (status !== "running" && status !== "paused")) return;

    const interval = setInterval(async () => {
      if (status === "running") {
        try {
          await fetch(`/api/rooms/${roomId}/tick`, { method: "POST" });
        } catch {
          // Best-effort recovery
        }
      }
    }, 15_000);

    return () => clearInterval(interval);
  }, [roomId, status]);

  // Infer phase
  const currentPhase = useMemo(
    () => inferPhase(messages, status, splitResult, pendingApproval),
    [messages, status, splitResult, pendingApproval],
  );

  const value = useMemo<BalaiRoomContextValue>(
    () => ({
      roomId,
      messages,
      splitResult,
      pendingApproval,
      status,
      starting,
      approving,
      mobileTab,
      currentPhase,
      handleStart,
      handleApproval,
      setMobileTab,
    }),
    [
      roomId,
      messages,
      splitResult,
      pendingApproval,
      status,
      starting,
      approving,
      mobileTab,
      currentPhase,
      handleStart,
      handleApproval,
    ],
  );

  return (
    <BalaiRoomContext.Provider value={value}>{children}</BalaiRoomContext.Provider>
  );
}
