/**
 * BandTransport — stub for Band (Thenvoi) HTTP API.
 *
 * Band SDK is Python-only. This stub provides the same interface as the KV
 * transport but is gated behind TRANSPORT=band. It would call Band's HTTP API
 * directly from Node.js if/when Band exposes one.
 *
 * TODO: Band currently only offers a Python SDK (`band-sdk` on PyPI, `thenvoi`
 * namespace). When/if Band provides a REST API or Node.js SDK:
 *   1. Replace getRoomState/setRoomState with Band room endpoints
 *   2. Replace publishEvent with Band message posting
 *   3. Use Band's WebSocket/SSE for live subscriptions
 *
 * See NOTES.md for detailed Band SDK research.
 */

import type { RoomState, RoomEvent } from "@/lib/orchestrator/types";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const BAND_REST_URL = process.env.THENVOI_REST_URL ?? "https://app.band.ai";

export async function getRoomState(
  _roomId: string
): Promise<RoomState | null> {
  // TODO: GET {BAND_REST_URL}/api/v1/rooms/{roomId}/state
  throw new Error(
    "BandTransport not implemented — Band SDK is Python-only. " +
      "Use TRANSPORT=local for the demo. See NOTES.md for details."
  );
}

export async function setRoomState(
  _roomId: string,
  _state: RoomState
): Promise<void> {
  // TODO: PUT {BAND_REST_URL}/api/v1/rooms/{roomId}/state
  throw new Error("BandTransport not implemented");
}

export async function publishEvent(
  _roomId: string,
  _event: RoomEvent
): Promise<void> {
  // TODO: POST {BAND_REST_URL}/api/v1/rooms/{roomId}/messages
  throw new Error("BandTransport not implemented");
}

export async function getRecentEvents(
  _roomId: string,
  _sinceId?: number
): Promise<RoomEvent[]> {
  // TODO: GET {BAND_REST_URL}/api/v1/rooms/{roomId}/messages?since={sinceId}
  throw new Error("BandTransport not implemented");
}

export async function addRunningRoom(_roomId: string): Promise<void> {
  throw new Error("BandTransport not implemented");
}

export async function removeRunningRoom(_roomId: string): Promise<void> {
  throw new Error("BandTransport not implemented");
}

export async function getRunningRooms(): Promise<string[]> {
  throw new Error("BandTransport not implemented");
}
