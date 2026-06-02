/**
 * POST /api/rooms/[roomId]/tick — Advance one orchestrator turn.
 *
 * Node runtime. Calls nextTick → executes actions → writes state.
 * If room is still running, schedules next tick via waitUntil.
 */

import { NextResponse } from "next/server";
import { executeTick } from "@/lib/orchestrator/tick-runner";

export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;

  const newState = await executeTick(roomId);

  if (!newState) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  // If room is still running, schedule next tick
  if (newState.status === "running" && newState.phase !== "done") {
    // Use waitUntil for self-rescheduling
    const baseUrl =
      process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000";

    const tickUrl = `${baseUrl}/api/rooms/${roomId}/tick`;

    // Small delay to avoid thundering herd
    const scheduleNextTick = async () => {
      await new Promise((r) => setTimeout(r, 500));
      try {
        await fetch(tickUrl, { method: "POST" });
      } catch (error) {
        console.error("Failed to schedule next tick:", error);
      }
    };

    // Use waitUntil if available (Vercel), otherwise fire-and-forget
    if (typeof globalThis !== "undefined" && "waitUntil" in globalThis) {
      (globalThis as unknown as { waitUntil: (p: Promise<unknown>) => void }).waitUntil(
        scheduleNextTick()
      );
    } else {
      scheduleNextTick();
    }
  }

  return NextResponse.json({
    roomId,
    status: newState.status,
    phase: newState.phase,
    turn: newState.turn,
  });
}
