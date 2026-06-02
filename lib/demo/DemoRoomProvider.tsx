"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from "react";
import type {
  BalaiRoomContextValue,
  RoomEvent,
  ApprovalInfo,
  SplitResult,
  MobileTab,
  RoomStatus,
  OrchestratorPhase,
} from "@/app/(ui)/components/types";
import { BalaiRoomContext } from "@/app/(ui)/components/BalaiRoomContext";
import { inferPhase } from "@/app/(ui)/components/utils";
import {
  DEMO_ROOM_ID,
  DEMO_STEPS,
  APPROVAL_STEP_INDEX,
  FINALIZE_APPROVED_INDEX,
  FINALIZE_REJECTED_INDEX,
} from "./fixtures";

// ── Extended context for demo controls ──

export interface DemoControls {
  /** Advance one step */
  nextStep: () => void;
  /** Toggle auto-play */
  toggleAutoPlay: () => void;
  /** Is auto-playing */
  autoPlaying: boolean;
  /** Jump directly to the approval gate */
  jumpToApproval: () => void;
  /** Jump directly to final decision (approved) */
  jumpToFinal: () => void;
  /** Reset demo to beginning */
  resetDemo: () => void;
  /** Current step index */
  stepIndex: number;
  /** Total steps before approval */
  totalPreApprovalSteps: number;
  /** Whether demo has been started */
  demoStarted: boolean;
  /** Whether approval was resolved */
  approvalResolved: boolean;
}

const DemoControlsContext = createContext<DemoControls | null>(null);

export function useDemoControls(): DemoControls {
  const ctx = useContext(DemoControlsContext);
  if (!ctx) throw new Error("useDemoControls must be used within DemoRoomProvider");
  return ctx;
}

// ── Provider ──

const AUTO_PLAY_INTERVAL = 2500; // ms between steps in auto mode

export function DemoRoomProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<RoomEvent[]>([]);
  const [splitResult, setSplitResult] = useState<SplitResult | null>(null);
  const [pendingApproval, setPendingApproval] = useState<ApprovalInfo | null>(null);
  const [status, setStatus] = useState<RoomStatus>("idle");
  const [mobileTab, setMobileTab] = useState<MobileTab>("room");
  const [stepIndex, setStepIndex] = useState(0);
  const [demoStarted, setDemoStarted] = useState(false);
  const [approvalResolved, setApprovalResolved] = useState(false);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Switch to decision tab on approval
  useEffect(() => {
    if (pendingApproval) setMobileTab("decision");
  }, [pendingApproval]);

  // ── Apply a step to state ──
  const applyStep = useCallback((idx: number, currentMessages: RoomEvent[]) => {
    const step = DEMO_STEPS[idx];
    if (!step) return currentMessages;

    const newMessages = [...currentMessages, step.message];
    setMessages(newMessages);

    if (step.splitResult) setSplitResult(step.splitResult);

    if (step.approval) {
      setPendingApproval(step.approval);
      setStatus("paused");
    }

    if (step.done) {
      setStatus("done");
    }

    return newMessages;
  }, []);

  // ── Next step ──
  const nextStep = useCallback(() => {
    if (!demoStarted) return;
    // Don't advance past approval gate until resolved
    if (pendingApproval) return;
    // Don't advance past done
    if (status === "done") return;

    const nextIdx = stepIndex + 1;
    if (nextIdx >= APPROVAL_STEP_INDEX + 1 && !approvalResolved) {
      // We're at or past the approval step, wait for resolution
      return;
    }

    setStepIndex(nextIdx);
    setMessages((prev) => {
      const step = DEMO_STEPS[nextIdx];
      if (!step) return prev;
      const newMsgs = [...prev, step.message];
      if (step.splitResult) setSplitResult(step.splitResult);
      if (step.approval) {
        setPendingApproval(step.approval);
        setStatus("paused");
      }
      if (step.done) setStatus("done");
      return newMsgs;
    });
  }, [demoStarted, pendingApproval, status, stepIndex, approvalResolved]);

  // ── Handle start ──
  const handleStart = useCallback(async () => {
    // Reset everything
    setMessages([]);
    setSplitResult(null);
    setPendingApproval(null);
    setStatus("running");
    setStepIndex(0);
    setDemoStarted(true);
    setApprovalResolved(false);
    setMobileTab("room");

    // Apply the first step
    const step = DEMO_STEPS[0];
    if (step) {
      setMessages([step.message]);
      if (step.splitResult) setSplitResult(step.splitResult);
    }
  }, []);

  // ── Handle approval ──
  const handleApproval = useCallback(
    async (approved: boolean) => {
      if (!pendingApproval) return;

      setPendingApproval(null);
      setApprovalResolved(true);
      setMobileTab("room");

      // Apply the finalization step
      const finalIdx = approved ? FINALIZE_APPROVED_INDEX : FINALIZE_REJECTED_INDEX;
      const step = DEMO_STEPS[finalIdx];
      if (step) {
        setMessages((prev) => [...prev, step.message]);
        setStatus("done");
        setStepIndex(finalIdx);
      }
    },
    [pendingApproval],
  );

  // ── Auto-play ──
  const toggleAutoPlay = useCallback(() => {
    setAutoPlaying((prev) => !prev);
  }, []);

  useEffect(() => {
    if (autoPlaying && demoStarted && !pendingApproval && status !== "done") {
      autoPlayRef.current = setInterval(() => {
        setStepIndex((prev) => {
          const nextIdx = prev + 1;
          // Stop before or at approval
          if (nextIdx > APPROVAL_STEP_INDEX) {
            setAutoPlaying(false);
            return prev;
          }
          const step = DEMO_STEPS[nextIdx];
          if (!step) {
            setAutoPlaying(false);
            return prev;
          }
          setMessages((prevMsgs) => {
            const newMsgs = [...prevMsgs, step.message];
            if (step.splitResult) setSplitResult(step.splitResult);
            if (step.approval) {
              setPendingApproval(step.approval);
              setStatus("paused");
              setAutoPlaying(false);
            }
            if (step.done) {
              setStatus("done");
              setAutoPlaying(false);
            }
            return newMsgs;
          });
          return nextIdx;
        });
      }, AUTO_PLAY_INTERVAL);
    } else {
      if (autoPlayRef.current) {
        clearInterval(autoPlayRef.current);
        autoPlayRef.current = null;
      }
    }

    return () => {
      if (autoPlayRef.current) {
        clearInterval(autoPlayRef.current);
        autoPlayRef.current = null;
      }
    };
  }, [autoPlaying, demoStarted, pendingApproval, status]);

  // ── Jump to approval ──
  const jumpToApproval = useCallback(() => {
    const msgs: RoomEvent[] = [];
    let sr: SplitResult | null = null;
    let ap: ApprovalInfo | null = null;

    for (let i = 0; i <= APPROVAL_STEP_INDEX; i++) {
      const step = DEMO_STEPS[i];
      if (!step) continue;
      msgs.push(step.message);
      if (step.splitResult) sr = step.splitResult;
      if (step.approval) ap = step.approval;
    }

    setMessages(msgs);
    setSplitResult(sr);
    setPendingApproval(ap);
    setStatus("paused");
    setStepIndex(APPROVAL_STEP_INDEX);
    setDemoStarted(true);
    setApprovalResolved(false);
    setAutoPlaying(false);
  }, []);

  // ── Jump to final ──
  const jumpToFinal = useCallback(() => {
    const msgs: RoomEvent[] = [];
    let sr: SplitResult | null = null;

    // All steps up to approval
    for (let i = 0; i <= APPROVAL_STEP_INDEX; i++) {
      const step = DEMO_STEPS[i];
      if (!step) continue;
      msgs.push(step.message);
      if (step.splitResult) sr = step.splitResult;
    }

    // Add the approved finalization
    const finalStep = DEMO_STEPS[FINALIZE_APPROVED_INDEX];
    if (finalStep) msgs.push(finalStep.message);

    setMessages(msgs);
    setSplitResult(sr);
    setPendingApproval(null);
    setStatus("done");
    setStepIndex(FINALIZE_APPROVED_INDEX);
    setDemoStarted(true);
    setApprovalResolved(true);
    setAutoPlaying(false);
  }, []);

  // ── Reset ──
  const resetDemo = useCallback(() => {
    setMessages([]);
    setSplitResult(null);
    setPendingApproval(null);
    setStatus("idle");
    setStepIndex(0);
    setDemoStarted(false);
    setApprovalResolved(false);
    setAutoPlaying(false);
  }, []);

  // ── Infer phase ──
  const currentPhase: OrchestratorPhase = useMemo(
    () => inferPhase(messages, status, splitResult, pendingApproval),
    [messages, status, splitResult, pendingApproval],
  );

  // ── Context values ──
  const roomValue = useMemo<BalaiRoomContextValue>(
    () => ({
      roomId: demoStarted ? DEMO_ROOM_ID : null,
      messages,
      splitResult,
      pendingApproval,
      status,
      starting: false,
      approving: false,
      mobileTab,
      currentPhase,
      handleStart,
      handleApproval,
      setMobileTab,
    }),
    [
      demoStarted,
      messages,
      splitResult,
      pendingApproval,
      status,
      mobileTab,
      currentPhase,
      handleStart,
      handleApproval,
    ],
  );

  const demoControlsValue = useMemo<DemoControls>(
    () => ({
      nextStep,
      toggleAutoPlay,
      autoPlaying,
      jumpToApproval,
      jumpToFinal,
      resetDemo,
      stepIndex,
      totalPreApprovalSteps: APPROVAL_STEP_INDEX + 1,
      demoStarted,
      approvalResolved,
    }),
    [nextStep, toggleAutoPlay, autoPlaying, jumpToApproval, jumpToFinal, resetDemo, stepIndex, demoStarted, approvalResolved],
  );

  return (
    <BalaiRoomContext.Provider value={roomValue}>
      <DemoControlsContext.Provider value={demoControlsValue}>
        {children}
      </DemoControlsContext.Provider>
    </BalaiRoomContext.Provider>
  );
}
