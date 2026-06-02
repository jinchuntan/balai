/**
 * KV transport — Upstash Redis wrapper for room state + pub/sub.
 *
 * Used in production on Vercel. LocalTransport is used for tests.
 */

import { Redis } from "@upstash/redis";
import type { RoomState, RoomEvent } from "@/lib/orchestrator/types";

const KV_TTL = 86400; // 24 hours
const MAX_EVENTS = 200;

function getRedis(): Redis {
  return new Redis({
    url: process.env.KV_REST_API_URL!,
    token: process.env.KV_REST_API_TOKEN!,
  });
}

// ── Room State ──

export async function getRoomState(
  roomId: string
): Promise<RoomState | null> {
  const redis = getRedis();
  const data = await redis.get<RoomState>(`room:${roomId}:state`);
  return data;
}

export async function setRoomState(
  roomId: string,
  state: RoomState
): Promise<void> {
  const redis = getRedis();
  await redis.set(`room:${roomId}:state`, JSON.stringify(state), {
    ex: KV_TTL,
  });
}

// ── Events ──

export async function publishEvent(
  roomId: string,
  event: RoomEvent
): Promise<void> {
  const redis = getRedis();
  const channel = `room:${roomId}:channel`;
  const listKey = `room:${roomId}:events`;

  // Append to capped list
  await redis.rpush(listKey, JSON.stringify(event));
  await redis.ltrim(listKey, -MAX_EVENTS, -1);
  await redis.expire(listKey, KV_TTL);

  // Publish for live subscribers
  await redis.publish(channel, JSON.stringify(event));
}

export async function getRecentEvents(
  roomId: string,
  sinceId?: number
): Promise<RoomEvent[]> {
  const redis = getRedis();
  const listKey = `room:${roomId}:events`;

  const raw = await redis.lrange<string>(listKey, 0, -1);
  const events: RoomEvent[] = raw.map((r) =>
    typeof r === "string" ? JSON.parse(r) : (r as unknown as RoomEvent)
  );

  if (sinceId !== undefined) {
    return events.filter((e) => e.id > sinceId);
  }
  return events;
}

// ── Running Rooms Registry ──

export async function addRunningRoom(roomId: string): Promise<void> {
  const redis = getRedis();
  await redis.sadd("rooms:running", roomId);
}

export async function removeRunningRoom(
  roomId: string
): Promise<void> {
  const redis = getRedis();
  await redis.srem("rooms:running", roomId);
}

export async function getRunningRooms(): Promise<string[]> {
  const redis = getRedis();
  const rooms = await redis.smembers("rooms:running");
  return rooms;
}
