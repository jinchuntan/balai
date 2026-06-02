/**
 * POST /api/approvals/[id] — Resolve a human-in-the-loop gate.
 *
 * Updates the approval row in Postgres, updates room state in KV,
 * emits "approval_resolved" event, and triggers next tick.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db/index";
import { approvals } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getRoomState, setRoomState, publishEvent } from "@/lib/transport/kv";
import type { RoomEvent } from "@/lib/orchestrator/types";

export const maxDuration = 30;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const approved: boolean = body.approved === true;

  // Update approval in Postgres
  let approval;
  try {
    const [updated] = await db
      .update(approvals)
      .set({
        status: approved ? "approved" : "rejected",
        decidedBy: "human",
        decidedAt: new Date(),
      })
      .where(eq(approvals.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Approval not found" },
        { status: 404 }
      );
    }
    approval = updated;
  } catch (error) {
    console.error("Failed to update approval:", error);
    return NextResponse.json(
      { error: "Failed to update approval" },
      { status: 500 }
    );
  }

  // Update room state in KV
  const roomId = approval.roomId;
  const state = await getRoomState(roomId);

  if (!state) {
    return NextResponse.json(
      { error: "Room state not found" },
      { status: 404 }
    );
  }

  // Record consent
  const residentName = approval.residentName;
  const updatedState = {
    ...state,
    consents: { ...state.consents, [residentName]: approved },
    pendingApproval: null,
    status: "running" as const,
  };

  await setRoomState(roomId, updatedState);

  // Emit approval_resolved event
  const eventCounter = updatedState.eventCounter + 1;
  const event: RoomEvent = {
    id: eventCounter,
    type: "approval_resolved",
    sender: "Penghulu",
    content: JSON.stringify({
      approvalId: id,
      residentName,
      approved,
    }),
    role: "system",
    timestamp: Date.now() / 1000,
  };
  updatedState.eventCounter = eventCounter;
  await setRoomState(roomId, updatedState);
  await publishEvent(roomId, event);

  // Trigger next tick to continue the flow
  const baseUrl =
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

  const scheduleNextTick = async () => {
    try {
      await fetch(`${baseUrl}/api/rooms/${roomId}/tick`, {
        method: "POST",
      });
    } catch (error) {
      console.error("Failed to trigger next tick after approval:", error);
    }
  };

  if (typeof globalThis !== "undefined" && "waitUntil" in globalThis) {
    (globalThis as unknown as { waitUntil: (p: Promise<unknown>) => void }).waitUntil(
      scheduleNextTick()
    );
  } else {
    scheduleNextTick();
  }

  return NextResponse.json({
    status: "ok",
    approved,
    residentName,
  });
}
