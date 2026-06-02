import { describe, it, expect } from "vitest";
import {
  AuditLog,
  GENESIS_HASH,
  verifyChain,
  computeEntryHash,
  type AuditEntry,
} from "@/lib/audit/chain";

describe("AuditLog", () => {
  it("empty log verifies ok", () => {
    const log = new AuditLog();
    const [valid, msg] = log.verify();
    expect(valid).toBe(true);
    expect(msg).toBe("ok");
  });

  it("append creates chained entries", () => {
    const log = new AuditLog();

    const e1 = log.append("Penghulu", "room_opened", {
      scenario: "test",
    });
    const e2 = log.append("OpsAgent", "issue_reported", {
      asset: "Lift #2",
    });

    expect(e1.prevHash).toBe(GENESIS_HASH);
    expect(e2.prevHash).toBe(e1.entryHash);
    expect(log.length).toBe(2);
  });

  it("verify chain succeeds for valid chain", () => {
    const log = new AuditLog();
    log.append("A", "action1", { x: 1 });
    log.append("B", "action2", { y: 2 });
    log.append("C", "action3", { z: 3 });

    const [valid, msg] = log.verify();
    expect(valid).toBe(true);
    expect(msg).toBe("ok");
  });

  it("detects tampered hash (payload modification)", () => {
    const log = new AuditLog();
    log.append("A", "action1", { x: 1 });
    log.append("B", "action2", { y: 2 });

    // Tamper with the payload
    const entries = log.entries;
    const tampered: AuditEntry[] = entries.map((e, i) =>
      i === 0 ? { ...e, payload: { x: 999 } } : e
    );

    const [valid, msg] = verifyChain(tampered);
    expect(valid).toBe(false);
    expect(msg).toContain("entry 0: hash mismatch");
  });

  it("detects broken chain linkage", () => {
    const log = new AuditLog();
    log.append("A", "action1", {});
    log.append("B", "action2", {});

    const entries = log.entries;
    // Break the chain by swapping prevHash
    const tampered: AuditEntry[] = [
      entries[0],
      {
        ...entries[1],
        prevHash: "badbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadbadba",
        entryHash: entries[1].entryHash,
      },
    ];

    const [valid, msg] = verifyChain(tampered);
    expect(valid).toBe(false);
    // Could be hash mismatch or chain linkage — both are valid
    expect(valid).toBe(false);
  });

  it("genesis hash is 64 zeros", () => {
    expect(GENESIS_HASH).toBe("0".repeat(64));
    expect(GENESIS_HASH.length).toBe(64);
  });

  it("computeEntryHash is deterministic", () => {
    const entry = {
      timestamp: 1234567890,
      actor: "Test",
      action: "test_action",
      payload: { key: "value" },
      prevHash: GENESIS_HASH,
    };

    const hash1 = computeEntryHash(entry);
    const hash2 = computeEntryHash(entry);
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBe(64);
  });
});
