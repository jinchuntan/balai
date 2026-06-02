"use client";

import { useEffect, useRef } from "react";
import { MessageSquare } from "lucide-react";
import { useBalaiRoom } from "./BalaiRoomProvider";
import AgentAvatar from "./AgentAvatar";
import { ROLE_CARD_CLASSES, ROLE_BADGE_CLASSES } from "./constants";
import { formatContent } from "./utils";

export default function ConversationStream() {
  const { messages, status } = useBalaiRoom();
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 overscroll-contain">
      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-[var(--card-elevated)] border border-[var(--border)] flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-7 h-7 text-[var(--muted-foreground)]" />
            </div>
            <p className="text-lg font-semibold text-[var(--foreground)]">
              Emergency Lift Repair
            </p>
            <p className="text-sm text-[var(--muted-foreground)] mt-1 max-w-[280px]">
              {status === "idle"
                ? "Launch the session to watch agents deliberate in real-time"
                : "Waiting for agents to begin..."}
            </p>
          </div>
        </div>
      )}

      {messages.map((msg) => {
        const isHighlight = msg.metadata && ("splitResult" in msg.metadata || "scenarioComplete" in msg.metadata);

        return (
          <div
            key={msg.id}
            className={`border-l-4 rounded-lg p-3 animate-fade-in-up ${
              ROLE_CARD_CLASSES[msg.role] ?? ROLE_CARD_CLASSES.system
            } ${isHighlight ? "ring-1 ring-[var(--primary)]/30" : ""}`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <AgentAvatar role={msg.role} size="sm" />
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  ROLE_BADGE_CLASSES[msg.role] ?? ROLE_BADGE_CLASSES.system
                }`}
              >
                {msg.sender}
              </span>
              <span className="text-[10px] text-[var(--muted-foreground)] ml-auto">
                {new Date(msg.timestamp * 1000).toLocaleTimeString()}
              </span>
            </div>
            <div className="text-sm whitespace-pre-wrap leading-relaxed break-words pl-9">
              {formatContent(msg.content)}
            </div>
          </div>
        );
      })}
      <div ref={chatEndRef} />
    </div>
  );
}
