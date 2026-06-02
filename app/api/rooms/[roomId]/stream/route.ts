/**
 * SSE stream endpoint — subscribes to a room's event channel.
 *
 * Edge runtime for long-lived connections.
 * Replays missed events via Last-Event-ID header, then streams live.
 * Sends a ping comment every 15s to keep proxies alive.
 */

export const runtime = "edge";
export const maxDuration = 300;

import { getRecentEvents } from "@/lib/transport/kv";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const lastEventId = request.headers.get("Last-Event-ID");
  const sinceId = lastEventId ? parseInt(lastEventId, 10) : undefined;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Replay missed events
      try {
        const missed = await getRecentEvents(roomId, sinceId);
        for (const event of missed) {
          const data = `id: ${event.id}\nevent: message\ndata: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(data));
        }
      } catch {
        // KV might not be available in dev — continue anyway
      }

      // Poll for new events every 2s (Upstash HTTP doesn't support true pub/sub)
      let lastSeenId = sinceId ?? 0;
      let running = true;

      const poll = async () => {
        while (running) {
          try {
            const events = await getRecentEvents(roomId, lastSeenId);
            for (const event of events) {
              const data = `id: ${event.id}\nevent: message\ndata: ${JSON.stringify(event)}\n\n`;
              controller.enqueue(encoder.encode(data));
              if (event.id > lastSeenId) lastSeenId = event.id;
            }
          } catch {
            // Ignore polling errors
          }

          // Ping every 15s to keep alive — interleaved with polling
          controller.enqueue(encoder.encode(": ping\n\n"));

          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      };

      poll().catch(() => {
        running = false;
      });

      // Clean up on abort
      request.signal.addEventListener("abort", () => {
        running = false;
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
