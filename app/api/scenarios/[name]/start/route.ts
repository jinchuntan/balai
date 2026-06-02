/**
 * POST /api/scenarios/[name]/start — Create a room and kick the first tick.
 *
 * Looks up the scenario by name, creates a room in Postgres + KV,
 * seeds agent state, and triggers the first tick.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getScenarioByName } from "@/lib/scenarios/broken-lift";
import { setRoomState, addRunningRoom } from "@/lib/transport/kv";
import { db } from "@/lib/db/index";
import { rooms } from "@/lib/db/schema";
import { GENESIS_HASH } from "@/lib/audit/chain";
import type { RoomState } from "@/lib/orchestrator/types";

export const maxDuration = 30;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;

  // Load scenario
  let scenario;
  try {
    scenario = getScenarioByName(name);
  } catch {
    return NextResponse.json(
      { error: `Unknown scenario: ${name}` },
      { status: 404 }
    );
  }

  // Create room in Postgres
  let roomId: string;
  try {
    const [inserted] = await db
      .insert(rooms)
      .values({
        scenario: name,
        status: "running",
      })
      .returning({ id: rooms.id });
    roomId = inserted.id;
  } catch (error) {
    console.error("Failed to create room:", error);
    return NextResponse.json(
      { error: "Failed to create room" },
      { status: 500 }
    );
  }

  // Seed initial state
  const initialState: RoomState = {
    id: roomId,
    status: "running",
    scenario: name,
    turn: 0,
    phase: "opening",
    agents: {},
    pendingApproval: null,
    chosenQuote: null,
    splitResult: null,
    consents: {},
    currentContractorIndex: 0,
    currentResidentIndex: 0,
    eventCounter: 0,
    scenarioData: scenario,
    lastAuditHash: GENESIS_HASH,
  };

  // Write to KV
  await setRoomState(roomId, initialState);
  await addRunningRoom(roomId);

  // Trigger first tick
  const baseUrl =
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

  const scheduleFirstTick = async () => {
    try {
      await fetch(`${baseUrl}/api/rooms/${roomId}/tick`, {
        method: "POST",
      });
    } catch (error) {
      console.error("Failed to trigger first tick:", error);
    }
  };

  if (typeof globalThis !== "undefined" && "waitUntil" in globalThis) {
    (globalThis as unknown as { waitUntil: (p: Promise<unknown>) => void }).waitUntil(
      scheduleFirstTick()
    );
  } else {
    scheduleFirstTick();
  }

  return NextResponse.json({ roomId, status: "started" });
}
