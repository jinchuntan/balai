/**
 * Hash-chained audit log.
 *
 * Each entry contains a SHA-256 hash of (prevHash + content) for tamper detection.
 * The chain can be verified with verifyChain().
 *
 * Uses Node.js crypto module (available in Vercel Node runtime).
 */

import { createHash } from "crypto";

export const GENESIS_HASH = "0".repeat(64);

export interface AuditEntry {
  timestamp: number;
  actor: string;
  action: string;
  payload: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
}

/**
 * Compute SHA-256 hash of prevHash + canonical JSON content.
 */
export function computeEntryHash(
  entry: Omit<AuditEntry, "entryHash">
): string {
  // Build canonical JSON with sorted keys (matches Python's sort_keys=True)
  const obj: Record<string, unknown> = {
    action: entry.action,
    actor: entry.actor,
    payload: entry.payload,
    prev_hash: entry.prevHash,
    timestamp: entry.timestamp,
  };

  const content = stableStringify(obj);
  return createHash("sha256").update(content).digest("hex");
}

/**
 * Deterministic JSON.stringify with sorted keys at all levels.
 * Matches Python's json.dumps(sort_keys=True).
 */
function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value))
    return "[" + value.map(stableStringify).join(",") + "]";
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    const pairs = keys.map(
      (k) =>
        JSON.stringify(k) +
        ":" +
        stableStringify((value as Record<string, unknown>)[k])
    );
    return "{" + pairs.join(",") + "}";
  }
  return JSON.stringify(value);
}

/**
 * Create a new audit entry chained to the previous hash.
 */
export function createAuditEntry(
  actor: string,
  action: string,
  payload: Record<string, unknown>,
  prevHash: string
): AuditEntry {
  const entry: Omit<AuditEntry, "entryHash"> = {
    timestamp: Date.now() / 1000,
    actor,
    action,
    payload,
    prevHash,
  };

  return {
    ...entry,
    entryHash: computeEntryHash(entry),
  };
}

/**
 * Verify the integrity of a chain of audit entries.
 *
 * @returns [valid, reason] — true if chain is intact, false with explanation if tampered.
 */
export function verifyChain(
  entries: AuditEntry[]
): [boolean, string] {
  if (entries.length === 0) {
    return [true, "ok"];
  }

  // Check genesis
  if (entries[0].prevHash !== GENESIS_HASH) {
    return [false, "first entry prevHash is not genesis"];
  }

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    // Recompute hash
    const expected = computeEntryHash({
      timestamp: entry.timestamp,
      actor: entry.actor,
      action: entry.action,
      payload: entry.payload,
      prevHash: entry.prevHash,
    });

    if (entry.entryHash !== expected) {
      return [
        false,
        `entry ${i}: hash mismatch (expected ${expected.slice(0, 12)}..., got ${entry.entryHash.slice(0, 12)}...)`,
      ];
    }

    // Check chain linkage
    if (i > 0 && entry.prevHash !== entries[i - 1].entryHash) {
      return [
        false,
        `entry ${i}: prevHash doesn't match entry ${i - 1}`,
      ];
    }
  }

  return [true, "ok"];
}

/**
 * In-memory audit log (for local testing without Postgres).
 */
export class AuditLog {
  private _entries: AuditEntry[] = [];

  append(
    actor: string,
    action: string,
    payload: Record<string, unknown> = {}
  ): AuditEntry {
    const prevHash =
      this._entries.length > 0
        ? this._entries[this._entries.length - 1].entryHash
        : GENESIS_HASH;

    const entry = createAuditEntry(actor, action, payload, prevHash);
    this._entries.push(entry);
    return entry;
  }

  verify(): [boolean, string] {
    return verifyChain(this._entries);
  }

  get entries(): AuditEntry[] {
    return [...this._entries];
  }

  get length(): number {
    return this._entries.length;
  }
}
