/**
 * LocalTransport — in-memory event store for testing without Redis.
 *
 * Implements the same interface as the KV transport but stores everything
 * in memory. Used in vitest and local dev without Vercel KV.
 */

import type { RoomState, RoomEvent } from "@/lib/orchestrator/types";

const rooms = new Map<string, RoomState>();
const events = new Map<string, RoomEvent[]>();
const listeners = new Map<string, ((event: RoomEvent) => void)[]>();
const runningRooms = new Set<string>();

export async function getRoomState(
  roomId: string
): Promise<RoomState | null> {
  return rooms.get(roomId) ?? null;
}

export async function setRoomState(
  roomId: string,
  state: RoomState
): Promise<void> {
  rooms.set(roomId, state);
}

export async function publishEvent(
  roomId: string,
  event: RoomEvent
): Promise<void> {
  const list = events.get(roomId) ?? [];
  list.push(event);
  // Cap at 200
  if (list.length > 200) {
    list.splice(0, list.length - 200);
  }
  events.set(roomId, list);

  // Notify listeners
  const cbs = listeners.get(roomId) ?? [];
  for (const cb of cbs) {
    cb(event);
  }
}

export async function getRecentEvents(
  roomId: string,
  sinceId?: number
): Promise<RoomEvent[]> {
  const list = events.get(roomId) ?? [];
  if (sinceId !== undefined) {
    return list.filter((e) => e.id > sinceId);
  }
  return [...list];
}

export function subscribe(
  roomId: string,
  cb: (event: RoomEvent) => void
): () => void {
  const cbs = listeners.get(roomId) ?? [];
  cbs.push(cb);
  listeners.set(roomId, cbs);

  return () => {
    const list = listeners.get(roomId) ?? [];
    const idx = list.indexOf(cb);
    if (idx >= 0) list.splice(idx, 1);
  };
}

export async function addRunningRoom(roomId: string): Promise<void> {
  runningRooms.add(roomId);
}

export async function removeRunningRoom(
  roomId: string
): Promise<void> {
  runningRooms.delete(roomId);
}

export async function getRunningRooms(): Promise<string[]> {
  return [...runningRooms];
}

/** Reset all state — for tests */
export function reset(): void {
  rooms.clear();
  events.clear();
  listeners.clear();
  runningRooms.clear();
}
