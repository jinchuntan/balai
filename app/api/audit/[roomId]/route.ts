/**
 * GET /api/audit/[roomId] — Paginated audit log.
 *
 * Returns audit entries for a room with chain verification.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db/index";
import { auditEvents } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { verifyChain, type AuditEntry } from "@/lib/audit/chain";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const url = new URL(request.url);
  const limit = parseInt(url.searchParams.get("limit") ?? "100", 10);
  const offset = parseInt(url.searchParams.get("offset") ?? "0", 10);

  try {
    const entries = await db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.roomId, roomId))
      .orderBy(asc(auditEvents.ts))
      .limit(limit)
      .offset(offset);

    // Convert to AuditEntry format for verification
    const chainEntries: AuditEntry[] = entries.map((e) => ({
      timestamp: e.ts.getTime() / 1000,
      actor: e.actor,
      action: e.type,
      payload: (e.payload ?? {}) as Record<string, unknown>,
      prevHash: e.prevHash,
      entryHash: e.hash,
    }));

    const [valid, reason] = verifyChain(chainEntries);

    return NextResponse.json({
      entries: entries.map((e) => ({
        id: e.id,
        ts: e.ts.toISOString(),
        actor: e.actor,
        type: e.type,
        payload: e.payload,
        hash: e.hash.slice(0, 12) + "...",
      })),
      total: entries.length,
      chainValid: valid,
      chainReason: reason,
    });
  } catch (error) {
    console.error("Failed to fetch audit entries:", error);
    return NextResponse.json(
      { error: "Failed to fetch audit entries" },
      { status: 500 }
    );
  }
}
