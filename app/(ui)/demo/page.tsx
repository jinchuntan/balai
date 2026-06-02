"use client";

import { useBalaiRoom } from "@/app/(ui)/components/BalaiRoomContext";
import { DemoRoomProvider } from "@/lib/demo/DemoRoomProvider";
import PresenterControls from "@/lib/demo/PresenterControls";
import HeroState from "@/app/(ui)/components/HeroState";
import BalaiShell from "@/app/(ui)/components/BalaiShell";
import { Monitor } from "lucide-react";

function DemoContent() {
  const { status } = useBalaiRoom();

  return (
    <div className="relative">
      {/* Demo Mode banner */}
      <div className="fixed top-0 left-0 right-0 z-[60] flex items-center justify-center gap-2 py-1 bg-[rgba(212,168,71,0.15)] border-b border-[rgba(212,168,71,0.3)] text-[10px] text-[var(--primary)]">
        <Monitor className="w-3 h-3" />
        <span className="font-medium uppercase tracking-wider">
          Demo Mode — deterministic scenario for presentation
        </span>
      </div>

      {/* Spacer for banner */}
      <div className="h-6" />

      {status === "idle" ? <DemoHero /> : <BalaiShell />}

      {/* Presenter controls */}
      <PresenterControls />
    </div>
  );
}

/** Demo-specific hero that overrides the audit link to /demo/audit */
function DemoHero() {
  return <HeroState />;
}

export default function DemoPage() {
  return (
    <DemoRoomProvider>
      <DemoContent />
    </DemoRoomProvider>
  );
}
