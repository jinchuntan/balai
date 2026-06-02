/**
 * GET /api/cron/heartbeat — Nudge any "running" room.
 *
 * Called by Vercel Cron every 1 minute. Fans out to each running room's /tick.
 * Idempotent — if a room already advanced this turn, the tick is a no-op.
 */

import { NextResponse } from "next/server";
import { getRunningRooms } from "@/lib/transport/kv";

export const maxDuration = 30;

export async function GET(request: Request) {
  // Verify cron secret in production
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const runningRooms = await getRunningRooms();

  if (runningRooms.length === 0) {
    return NextResponse.json({ status: "ok", rooms: 0 });
  }

  const baseUrl =
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

  // Fan out: POST to each room's /tick
  const results = await Promise.allSettled(
    runningRooms.map(async (roomId) => {
      const res = await fetch(`${baseUrl}/api/rooms/${roomId}/tick`, {
        method: "POST",
      });
      return { roomId, status: res.status };
    })
  );

  return NextResponse.json({
    status: "ok",
    rooms: runningRooms.length,
    results: results.map((r) =>
      r.status === "fulfilled" ? r.value : { error: String(r.reason) }
    ),
  });
}
