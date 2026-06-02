"use client";

import {
  Scale,
  Wrench,
  Shield,
  Users,
  HardHat,
  ArrowRight,
  Layers,
  ShieldCheck,
  FileSearch,
} from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomContext";

const PIPELINE = [
  { icon: Wrench, label: "OpsAgent", color: "var(--ops)" },
  { icon: Scale, label: "Penghulu", color: "var(--penghulu)" },
  { icon: HardHat, label: "Contractors", color: "var(--contractor)" },
  { icon: Shield, label: "Committee", color: "var(--committee)" },
  { icon: Users, label: "Residents", color: "var(--resident)" },
];

export default function HeroState() {
  const { handleStart, starting } = useBalaiRoom();

  return (
    <div className="h-dvh flex flex-col items-center justify-center px-4 py-8 overflow-y-auto">
      <div className="max-w-3xl w-full flex flex-col items-center text-center">
        {/* Badge */}
        <span className="text-[10px] font-medium uppercase tracking-widest text-[var(--muted-foreground)] mb-4 px-3 py-1 rounded-full border border-[var(--border)]">
          Band of Agents Hackathon
        </span>

        {/* Title */}
        <h1 className="text-4xl sm:text-5xl font-bold mb-2 bg-gradient-to-r from-[var(--primary)] to-amber-400 bg-clip-text text-transparent">
          Balai
        </h1>
        <p className="text-lg sm:text-xl text-[var(--muted-foreground)] mb-2">
          Agentic Meeting Hall
        </p>
        <p className="text-sm text-[var(--muted-foreground)] max-w-md mb-8 leading-relaxed">
          A transparent decision room where AI agents negotiate, review costs,
          and escalate high-stakes approvals with humans in the loop.
        </p>

        {/* CTA */}
        <button
          onClick={handleStart}
          disabled={starting}
          className="px-8 py-4 text-base font-semibold rounded-xl bg-gradient-to-r from-[var(--primary)] to-amber-500 text-[var(--primary-foreground)] shadow-[0_0_24px_rgba(212,168,71,0.25)] hover:shadow-[0_0_32px_rgba(212,168,71,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 touch-manipulation mb-10"
        >
          {starting ? "Launching..." : "Launch Emergency Session"}
        </button>

        {/* Demo link */}
        <a
          href="/demo"
          className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors mb-10 -mt-6"
        >
          or launch Demo Mode (offline, no API keys needed)
        </a>

        {/* Agent Pipeline */}
        <div className="w-full glass rounded-xl p-4 sm:p-6 mb-8">
          <p className="text-xs uppercase tracking-wider text-[var(--muted-foreground)] mb-4 font-medium">
            Multi-Agent Coordination Pipeline
          </p>
          <div className="flex items-center justify-center gap-1 sm:gap-2 flex-wrap">
            {PIPELINE.map((agent, i) => (
              <div key={agent.label} className="flex items-center gap-1 sm:gap-2">
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: `color-mix(in srgb, ${agent.color} 20%, transparent)` }}
                  >
                    <agent.icon className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: agent.color }} />
                  </div>
                  <span className="text-[9px] sm:text-[10px] text-[var(--muted-foreground)] whitespace-nowrap">
                    {agent.label}
                  </span>
                </div>
                {i < PIPELINE.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-[var(--muted-foreground)] opacity-50 shrink-0 mb-4" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Value Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full mb-8">
          <div className="glass rounded-xl p-4 text-left">
            <Layers className="w-5 h-5 text-[var(--penghulu)] mb-2" />
            <h3 className="text-sm font-semibold mb-1">Multi-Agent Deliberation</h3>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              5 specialized AI agents with distinct mandates coordinate through a neutral arbiter.
            </p>
          </div>
          <div className="glass rounded-xl p-4 text-left">
            <ShieldCheck className="w-5 h-5 text-[var(--primary)] mb-2" />
            <h3 className="text-sm font-semibold mb-1">Human Approval Gates</h3>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              Budget cap enforcement pauses the workflow until a human decision is made.
            </p>
          </div>
          <div className="glass rounded-xl p-4 text-left">
            <FileSearch className="w-5 h-5 text-[var(--resident)] mb-2" />
            <h3 className="text-sm font-semibold mb-1">Tamper-Proof Audit</h3>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              Every action is sealed into a SHA-256 hash-chained immutable audit trail.
            </p>
          </div>
        </div>

        {/* Cultural note */}
        <p className="text-xs text-[var(--muted-foreground)] italic max-w-lg">
          Inspired by gotong-royong — the Malaysian tradition of communal cooperation
          with transparent accountability.
        </p>
      </div>
    </div>
  );
}
