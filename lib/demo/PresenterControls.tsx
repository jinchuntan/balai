"use client";

import {
  Play,
  Pause,
  SkipForward,
  FastForward,
  RotateCcw,
  ShieldCheck,
  Flag,
} from "lucide-react";
import { useDemoControls } from "./DemoRoomProvider";

export default function PresenterControls() {
  const {
    nextStep,
    toggleAutoPlay,
    autoPlaying,
    jumpToApproval,
    jumpToFinal,
    resetDemo,
    stepIndex,
    totalPreApprovalSteps,
    demoStarted,
    approvalResolved,
  } = useDemoControls();

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 glass rounded-2xl px-4 py-3 flex items-center gap-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      {/* Progress */}
      <span className="text-[10px] text-[var(--muted-foreground)] tabular-nums w-14 text-center shrink-0">
        {stepIndex + 1}/{totalPreApprovalSteps}
      </span>

      {/* Divider */}
      <div className="w-px h-6 bg-[var(--border)]" />

      {/* Next Step */}
      <button
        onClick={nextStep}
        disabled={!demoStarted || autoPlaying}
        title="Next Step"
        className="p-2 rounded-lg hover:bg-[rgba(255,255,255,0.1)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors touch-manipulation"
      >
        <SkipForward className="w-4 h-4" />
      </button>

      {/* Auto Play */}
      <button
        onClick={toggleAutoPlay}
        disabled={!demoStarted}
        title={autoPlaying ? "Pause Auto" : "Auto Run"}
        className={`p-2 rounded-lg transition-colors touch-manipulation ${
          autoPlaying
            ? "bg-[rgba(212,168,71,0.2)] text-[var(--primary)]"
            : "hover:bg-[rgba(255,255,255,0.1)]"
        } disabled:opacity-30 disabled:cursor-not-allowed`}
      >
        {autoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
      </button>

      {/* Divider */}
      <div className="w-px h-6 bg-[var(--border)]" />

      {/* Jump to Approval */}
      <button
        onClick={jumpToApproval}
        title="Jump to Approval"
        className="p-2 rounded-lg hover:bg-[rgba(255,255,255,0.1)] transition-colors touch-manipulation text-[#fde047]"
      >
        <ShieldCheck className="w-4 h-4" />
      </button>

      {/* Jump to Final */}
      <button
        onClick={jumpToFinal}
        title="Jump to Final Decision"
        className="p-2 rounded-lg hover:bg-[rgba(255,255,255,0.1)] transition-colors touch-manipulation text-[#86efac]"
      >
        <Flag className="w-4 h-4" />
      </button>

      {/* Divider */}
      <div className="w-px h-6 bg-[var(--border)]" />

      {/* Reset */}
      <button
        onClick={resetDemo}
        title="Reset Demo"
        className="p-2 rounded-lg hover:bg-[rgba(255,255,255,0.1)] transition-colors touch-manipulation text-[var(--muted-foreground)]"
      >
        <RotateCcw className="w-4 h-4" />
      </button>
    </div>
  );
}
